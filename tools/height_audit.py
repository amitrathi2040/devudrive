"""Aggregate public height evidence; never assign a height to a game building."""
import argparse
import gzip
import json
import math
import re
import runpy
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from xml.etree import ElementTree

import pyarrow.parquet as pq
import requests
from shapely import Point, Polygon, STRtree, from_wkb, union_all
from shapely.affinity import affine_transform
from shapely.geometry import shape
from shapely.ops import substring

from overture import BUCKET, ROOT, Download, RemoteFile

RELEASE = '2026-12-16.0'
MS = ('https://bfppub.z5.web.core.windows.net/2026-11-12/global-buildings.geojsonl/'
      'RegionName=India/quadkey=123301331/part-00073-4b4e6876-7466-49a9-940f-834dab87ccde.c000.csv.gz')


def sample():
    data = json.loads((ROOT / 'public/kachiguda.json').read_text())
    ride = runpy.run_path(str(ROOT / 'tools/ward-network.py'))['ride']
    wall = runpy.run_path(str(ROOT / 'tools/street-sources.py'))['wall']
    route = substring(ride((ROOT / 'public/index.html').read_text(), 'stationMarket', data), 0, 5000)
    if route.length < 4999.99 or Point(route.coords[0]).distance(Point(30710, -10410)) > 10:
        raise ValueError('Station sample changed')
    ward = union_all([Polygon(p[0], p[1:]) for p in data['ward']['polygons']])
    matrix = [1 / (10 * data['east']), 0, 0, -1 / 1111950, *data['origin']]
    zones = {}
    for name, zone in [('station', route.buffer(300)), ('ward', ward)]:
        targets, baseline, ids = [], Counter(), {}
        for osm_id, ring, *_, meta in data['buildings']:
            poly = Polygon(ring)
            if not poly.intersects(zone):
                continue
            baseline[meta['heightSource']] += 1
            ids[osm_id] = meta['heightSource']
            if name == 'ward' or wall(poly, route) is not None:
                targets.append(affine_transform(poly.buffer(0), matrix))
        print(name, data['timestamp'], dict(baseline), len(targets), 'targets')
        zones[name] = affine_transform(zone, matrix), STRtree(targets), ids
    return zones


def scan(file, bounds):
    parquet = pq.ParquetFile(file)
    w, s, e, n = bounds
    limits = {'bbox.xmin': e, 'bbox.ymin': n, 'bbox.xmax': w, 'bbox.ymax': s}
    indices = {parquet.schema.column(i).path: i for i in range(len(parquet.schema))}
    columns = ['bbox', 'geometry', 'sources', 'height', 'num_floors']
    if not set(columns) <= set(parquet.schema_arrow.names):
        raise ValueError('Unexpected Buildings schema')
    for i in range(parquet.num_row_groups):
        group = parquet.metadata.row_group(i)
        for key, limit in limits.items():
            st = group.column(indices[key]).statistics
            if st and st.has_min_max and (st.min > limit if key.endswith('min') else st.max < limit):
                break
        else:
            for batch in parquet.iter_batches(8192, row_groups=[i], columns=columns, use_threads=False):
                for j, b in enumerate(batch.column('bbox').to_pylist()):
                    if b['xmin'] <= e and b['ymin'] <= n and b['xmax'] >= w and b['ymax'] >= s:
                        row = batch.slice(j, 1).to_pylist()[0]
                        yield from_wkb(row['geometry']), row


def overture_rows(kind, bounds, download):
    prefix = f'release/{RELEASE}/theme=buildings/type={kind}/'
    response = requests.get(BUCKET, params={'list-type': 2, 'prefix': prefix}, timeout=30)
    response.raise_for_status()
    root = ElementTree.fromstring(response.content)
    files = [(BUCKET + item.findtext('{*}Key'), int(item.findtext('{*}Size')))
             for item in root.findall('{*}Contents') if item.findtext('{*}Key').endswith('.parquet')]
    if not files or root.findtext('{*}IsTruncated') != 'false':
        raise ValueError('Incomplete release listing')

    def query(part):
        with RemoteFile(download, *part) as file:
            return list(scan(file, bounds))

    with ThreadPoolExecutor(max_workers=6) as pool:
        for rows in pool.map(query, files):
            yield from rows
    print(kind, len(files), 'files;', download.bytes, 'cumulative Parquet bytes')


def microsoft_rows(bounds):
    w, s, e, n = bounds
    for lon, lat in [(w, s), (e, n)]:
        x = int((lon + 180) / 360 * 512)
        y = int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) * 256)
        key = ''.join(str((x >> i & 1) + 2 * (y >> i & 1)) for i in reversed(range(9)))
        if f'quadkey={key}/' not in MS:
            raise ValueError('Sample exceeds Microsoft tile')
    with requests.get(MS, stream=True, timeout=60, allow_redirects=False) as r:
        if r.status_code != 200 or not 0 < int(r.headers['Content-Length']) <= 96 * 1024**2:
            raise ValueError('Unexpected Microsoft tile response')
        with gzip.GzipFile(fileobj=r.raw) as stream:
            for line in stream:
                if stream.tell() > 1024**3:
                    raise ValueError('Uncompressed tile budget exceeded')
                feature = json.loads(line)
                geom = feature['geometry']
                if geom['type'] != 'Polygon':
                    raise ValueError('Unexpected tile geometry')
                xs, ys = zip(*geom['coordinates'][0])
                if min(xs) <= e and max(xs) >= w and min(ys) <= n and max(ys) >= s:
                    props = feature['properties']
                    yield shape(geom), {'height': props['height'], 'sources': [{'property': '', 'dataset': 'Microsoft'}]}
        print('Microsoft', r.raw.tell(), 'compressed bytes', r.headers.get('ETag'))


def sources_for(row, field):
    sources = row['sources'] or []
    specific = [s for s in sources if s['property'] in (field, '/' + field, '$.' + field)]
    return specific or [s for s in sources if s['property'] == '']


def lineage(row, field):
    return '+'.join(sorted({s['dataset'] or '?' for s in sources_for(row, field)})) or '?'


def shared(row, field, ids, expected=None):
    for source in sources_for(row, field):
        if source['dataset'] == 'OpenStreetMap':
            match = re.fullmatch(r'w(\d+)(?:@\d+)?', source['record_id'] or '')
            if match and int(match[1]) in ids and (not expected or ids[int(match[1])] == expected):
                return True
    return False


def positive(value):
    return type(value) in (int, float) and math.isfinite(value) and value > 0


def audit(rows, zones):
    counts = {name: Counter() for name in zones}
    hits = {name: {'any': set(), 'height': set(), 'floors': set()} for name in zones}
    for geom, row in rows:
        if not geom.is_valid or geom.is_empty:
            raise ValueError('Invalid source geometry in query bounds')
        for name, (zone, tree, ids) in zones.items():
            if not zone.intersects(geom):
                continue
            c = counts[name]
            c['records'] += 1
            c['geometry:' + lineage(row, 'geometry')] += 1
            c['shared_way'] += shared(row, 'geometry', ids)
            if row['height'] is None:
                c['null_height'] += 1
            matches = [i for i in tree.query(geom) if tree.geometries[i].intersection(geom).area > 0]
            hits[name]['any'].update(matches)
            for key, field in [('height', 'height'), ('floors', 'num_floors')]:
                if positive(row.get(field)):
                    c[key] += 1
                    c[key + ':' + lineage(row, field)] += 1
                    if key == 'floors':
                        c['shared_levels_way'] += shared(row, field, ids, 'levels')
                    hits[name][key].update(matches)
    for name, groups in hits.items():
        for key, ids in groups.items():
            counts[name]['targets_' + key] = len(ids)
    return counts


def render(results, zones, path):
    from PIL import Image, ImageDraw, ImageFont
    image = Image.new('RGB', (1220, 640), '#102238')
    draw = ImageDraw.Draw(image)

    def text(x, y, value, size=23, color='white'):
        draw.text((x, y), str(value), fill=color, font=ImageFont.truetype('Arial.ttf', size))

    text(40, 28, 'Kacheguda  /  Height evidence', 36)
    text(40, 86, f'Overture {RELEASE}   +   Microsoft 2026-11-12   |   positive values only')
    columns = [40, 270, 548, 710, 886, 1040]
    for x, title in zip(columns, ['Area', 'Source', 'Records', 'Overlaps', 'Heights', 'Floors']):
        text(x, 152, title, 23, '#54ffca')
    for i, (name, (_, tree, _)) in enumerate(zones.items()):
        for j, (kind, counts) in enumerate(results.items()):
            c = counts[name]
            y = 206 + 166*i + 44*j
            area = ['First 500 m', 'Ward 80'][i] if j == 0 else ''
            values = [area, kind, c['records'], f"{c['targets_any']}/{len(tree)}", c['height'],
                      '-' if kind == 'Microsoft' else c['floors']]
            for x, value in zip(columns, values):
                text(x, y, value)
    text(40, 522, 'Overlaps count target outlines with any positive area in common. They do not confirm identity.', 22)
    text(40, 572, '© OpenStreetMap contributors (openstreetmap.org/copyright) | Overture Maps Foundation | Google Open Buildings | Microsoft', 18)
    image.save(path)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--live', action='store_true', help='read pinned public datasets')
    parser.add_argument('--image', help='save a PNG summary of a complete live run')
    args = parser.parse_args()
    if args.image and not args.live:
        parser.error('--image requires --live')
    zones = sample()
    if not args.live:
        return
    bounds = union_all([zone for zone, _, _ in zones.values()]).bounds
    download = Download()
    results = {}
    for kind in ['building', 'building_part', 'Microsoft']:
        rows = microsoft_rows(bounds) if kind == 'Microsoft' else overture_rows(kind, bounds, download)
        results[kind] = audit(rows, zones)
        print(kind, json.dumps(results[kind], sort_keys=True), flush=True)
    if args.image:
        render(results, zones, args.image)


if __name__ == '__main__':
    main()
