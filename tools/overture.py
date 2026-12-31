"""Audit public Overture transportation segments against the bundled map."""
import argparse
import io
import json
import re
import threading
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from xml.etree import ElementTree

import pyarrow.parquet as pq
import requests
from shapely import box, from_wkb
from shapely.geometry import mapping

ROOT = Path(__file__).resolve().parents[1]
BUCKET = 'https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/'
RELEASE = '2026-12-16.0'
CREDIT = '© OpenStreetMap contributors, Overture Maps Foundation. Data from TomTom.'


class Download:
    def __init__(self, limit=512 * 1024**2):
        self.limit = limit
        self.bytes = 0
        self.lock = threading.Lock()

    def get(self, url, start, end, size):
        with self.lock:
            if self.bytes + end - start > self.limit:
                raise ValueError('Parquet byte budget exceeded')
            self.bytes += end - start
        headers = {'Range': f'bytes={start}-{end-1}', 'Accept-Encoding': 'identity'}
        with requests.get(url, headers=headers, stream=True, timeout=60, allow_redirects=False) as r:
            r.raise_for_status()
            if r.status_code != 206 or r.headers.get('Content-Range') != f'bytes {start}-{end-1}/{size}':
                raise IOError(f'Unexpected range response: {r.status_code} {url}')
            data = r.raw.read(end - start)
            if len(data) != end - start:
                raise IOError('Incomplete range')
            return data


class RemoteFile(io.RawIOBase):
    def __init__(self, download, url, size):
        self.download, self.url, self.size = download, url, size
        self.pos = 0

    def readable(self):
        return True

    def seekable(self):
        return True

    def tell(self):
        return self.pos

    def seek(self, offset, whence=0):
        self.pos = (0, self.pos, self.size)[whence] + offset
        return self.pos

    def read(self, n=-1):
        end = self.size if n < 0 else min(self.pos + n, self.size)
        if end <= self.pos:
            return b''
        data = self.download.get(self.url, self.pos, end, self.size)
        self.pos = end
        return data


def parts(release):
    prefix = f'release/{release}/theme=transportation/type=segment/'
    with requests.get(BUCKET, params={'list-type': 2, 'prefix': prefix}, timeout=30) as r:
        r.raise_for_status()
        root = ElementTree.fromstring(r.content)
    files = [(BUCKET + item.findtext('{*}Key'), int(item.findtext('{*}Size')))
             for item in root.findall('{*}Contents') if item.findtext('{*}Key').endswith('.parquet')]
    if not files or root.findtext('{*}IsTruncated') != 'false':
        raise ValueError('Missing or incomplete release listing')
    return files


def scan(file, bounds, stats):
    parquet = pq.ParquetFile(file)
    w, s, e, n = bounds
    limits = {'bbox.xmin': e, 'bbox.ymin': n, 'bbox.xmax': w, 'bbox.ymax': s}
    indices = {parquet.schema.column(i).path: i for i in range(len(parquet.schema))}
    area = box(*bounds)
    stats['groups'] += parquet.num_row_groups
    for i in range(parquet.num_row_groups):
        group = parquet.metadata.row_group(i)
        for key, limit in limits.items():
            st = group.column(indices[key]).statistics
            if st and st.has_min_max and (st.min > limit if key.endswith('min') else st.max < limit):
                break
        else:
            stats['groups_read'] += 1
            columns = ['bbox', 'subtype', 'id', 'class', 'names.primary', 'geometry', 'sources', 'level_rules']
            table = parquet.read_row_group(i, columns=columns, use_threads=False)
            for row in table.to_pylist():
                b = row['bbox']
                if row['subtype'] != 'road' or b['xmin'] > e or b['xmax'] < w or b['ymin'] > n or b['ymax'] < s:
                    continue
                line = from_wkb(row['geometry'])
                if line.geom_type != 'LineString' or not line.is_valid:
                    raise ValueError(f"Invalid segment {row['id']}")
                if not area.intersects(line):
                    continue
                stats['roads'] += 1
                name = ((row['names'] or {}).get('primary') or '').strip()
                if name:
                    yield row, name, mapping(line)


def feature(row, name, geometry, release, url):
    rules = row['level_rules'] or []
    layer = None
    if len(rules) == 1 and rules[0]['between'] in (None, [0, 1]):
        layer = rules[0]['value']
    lineage = dict(release=release, attribution=CREDIT, sources=row['sources'] or [], level_rules=rules)
    props = dict(id=row['id'], name=name, source='Overture Maps Foundation',
                 license='ODbL-1.0', observed_at=release[:10], road_class=row['class'],
                 layer=layer, source_url=url, lineage=lineage)
    return dict(type='Feature', properties=props, geometry=geometry)


def way_ids(props):
    for source in props['lineage']['sources']:
        if source['dataset'] == 'OpenStreetMap' and source['property'] == '':
            match = re.fullmatch(r'w(\d+)(?:@\d+)?', source['record_id'] or '')
            if match:
                yield int(match[1])


def overlap(features, roads):
    props = [f['properties'] for f in features]
    names = {p['name'] for p in props}
    ways = [set(way_ids(p)) for p in props]
    all_ids = set().union(*ways)
    local = {r[0] for r in roads}
    unnamed = {r[0] for r in roads if not r[2]}
    return dict(names=len(names), names_absent=len(names - {r[2] for r in roads}),
                explicit_layer=sum(p['layer'] is not None for p in props),
                with_osm_way=sum(bool(ids) for ids in ways), osm_ways=len(all_ids),
                shared_ways=len(local & all_ids), shared_unnamed_ways=len(unnamed & all_ids),
                segments_sharing_way=sum(bool(local & ids) for ids in ways),
                datasets=Counter(s['dataset'] for p in props for s in p['lineage']['sources']))


def audit(release, base):
    if not re.fullmatch(r'\d{4}-\d{2}-\d{2}\.\d+', release):
        raise ValueError('Expected YYYY-MM-DD.N')
    files = parts(release)
    download = Download()

    def query(part):
        url, size = part
        counts = Counter()
        features = []
        with RemoteFile(download, url, size) as file:
            for row, name, geometry in scan(file, base['bounds'], counts):
                features.append(feature(row, name, geometry, release, url))
        return counts, features

    stats = Counter(files=len(files))
    features = []
    with ThreadPoolExecutor(max_workers=6) as pool:
        for counts, batch in pool.map(query, files):
            stats.update(counts)
            features.extend(batch)
    features.sort(key=lambda f: f['properties']['id'])
    if len({f['properties']['id'] for f in features}) != len(features):
        raise ValueError('Duplicate segment ID')
    stats.update(parquet_bytes=download.bytes, named=len(features))
    return dict(type='FeatureCollection', release=release, attribution=CREDIT,
                license='https://opendatacommons.org/licenses/odbl/1-0/', features=features), stats


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--release', default=RELEASE)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    base = json.loads((ROOT / 'public/kachiguda.json').read_text())
    result, stats = audit(args.release, base)
    payload = json.dumps(result, ensure_ascii=False, allow_nan=False)
    with args.output.open('x', encoding='utf8') as out:
        out.write(payload)
    print(json.dumps({**stats, **overlap(result['features'], base['roads'])}, indent=2))
