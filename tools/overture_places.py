"""Bounded Places audit. Only repeated public brands can reach the planner."""
import argparse
import csv
import io
import json
import math
import re
import struct
import subprocess
import unicodedata
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from xml.etree import ElementTree

import pyarrow.parquet as pq
import requests

from overture import BUCKET, Download, RemoteFile, ROOT

RELEASE = '2026-12-16.0'
HTML = ROOT / 'public/index.html'
REPORT = ROOT / 'docs/review/overture-places/cells.csv'
LICENSE = 'CDLA-Permissive-2.0'
PUBLIC = {'restaurant': {'pizza_restaurant', 'fast_food_restaurant', 'burger_restaurant'},
          'shopping': {'supermarket', 'department_store', 'electronics_store'},
          'coffee_shop': {'coffee_shop'}}
COLUMNS = ['id', 'geometry', 'names.primary', 'brand.names.primary', 'basic_category',
           'taxonomy.primary', 'confidence', 'operating_status'] + [
               'sources.list.element.' + field for field in ('dataset', 'license', 'update_time', 'property')]


def parts(release):
    prefix = f'release/{release}/theme=places/type=place/'
    with requests.get(BUCKET, params={'list-type': 2, 'prefix': prefix}, timeout=30) as response:
        response.raise_for_status()
        root = ElementTree.fromstring(response.content)
    files = [(BUCKET + item.findtext('{*}Key'), int(item.findtext('{*}Size')))
             for item in root.findall('{*}Contents') if item.findtext('{*}Key').endswith('.parquet')]
    if not 0 < len(files) <= 64 or root.findtext('{*}IsTruncated') != 'false':
        raise ValueError('Missing, oversized or truncated Places listing')
    return files


def scan(file, bounds):
    p = pq.ParquetFile(file)
    columns = {p.schema.column(i).path: i for i in range(len(p.schema))}
    if not set(COLUMNS).issubset(columns):
        raise ValueError('Unsupported Places schema')
    w, s, e, n = bounds
    rows = []
    for i in range(p.num_row_groups):
        g = p.metadata.row_group(i)
        # Parquet bbox values are rounded outwards; use WKB for exact inclusion.
        for field, limit, lower in [('xmin', e, True), ('ymin', n, True),
                                    ('xmax', w, False), ('ymax', s, False)]:
            stats = g.column(columns['bbox.' + field]).statistics
            if stats and stats.has_min_max and (stats.min > limit if lower else stats.max < limit):
                break
        else:
            for batch in p.iter_batches(4096, row_groups=[i], columns=COLUMNS, use_threads=False):
                for j, raw in enumerate(batch.column('geometry').to_pylist()):
                    order, kind, lon, lat = struct.unpack('<BIdd', raw)
                    if (order, kind) != (1, 1) or not (math.isfinite(lon) and math.isfinite(lat)):
                        raise ValueError('Expected little-endian WKB point')
                    if w <= lon <= e and s <= lat <= n:
                        row = batch.slice(j, 1).to_pylist()[0]
                        del row['geometry']
                        rows.append(dict(row, pos=[lon, lat]))
    return rows


def directory(include_supplement=False):
    # Run the same name/alias and building-centroid logic as the game, without
    # the generated supplement. Nothing from the directory is printed or saved.
    code = r"""
const fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('public/index.html','utf8'), data=require('./public/kachiguda.json');
const section=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
const script=section('const publicLandmarks=', 'async function loadNeighborhood')+
 section('function localKey(', 'function addLocalLabels(')+`
 data.places.push(...publicLandmarks);
 localDirectory(data).map(({key,alias,pos})=>[key,alias,pos])`;
const base=script.replace(/const overturePlaces=\[.*?\];/s,'const overturePlaces=[];');
process.stdout.write(JSON.stringify(vm.runInNewContext(process.argv[1]==='full'?script:base,{data})));
"""
    return json.loads(subprocess.check_output(['node', '-e', code, 'full' if include_supplement else 'base'], cwd=ROOT))


def key(text):
    text = unicodedata.normalize('NFKC', text).lower()
    return ''.join(c for c in text if unicodedata.category(c)[0] in 'LMN').replace(
        'kacheguda', 'kachiguda').replace('bazaar', 'bazar')


def distance(a, b, east):
    return math.hypot((a[0]-b[0])*east, (a[1]-b[1])*111195)


def duplicate(name, pos, entries, east):
    for primary, alias, other in entries:
        if distance(pos, other, east) <= 150:
            for label in (primary, alias):
                if label == name or (min(len(label), len(name)) >= 5 and (label in name or name in label)):
                    return True
    return False


def provenance(row, release):
    sources = {}
    for source in row.get('sources') or []:
        field, provider = source.get('property'), source.get('dataset')
        allowed = {'': {'meta', 'PinMeTo'}, '/properties/operating_status': {'PinMeTo'},
                   '/properties/confidence': {'Overture'}}
        if (source.get('license') != LICENSE or provider not in allowed.get(field, set())
                or field in sources):
            return None
        stamp = (source.get('update_time') or '')[:10]
        try:
            age = (date.fromisoformat(release[:10]) - date.fromisoformat(stamp)).days
        except ValueError:
            return None
        if not 0 <= age <= 90:
            return None
        sources[field] = [provider, stamp]
    if '' in sources and '/properties/operating_status' in sources:
        return sources


def public_brand(row):
    # Only a repeated structured brand can be displayed. Never publish free-form
    # branch suffixes (which may contain addresses or franchisee names).
    brand = (((row.get('brand') or {}).get('names') or {}).get('primary') or '')
    if re.fullmatch(r"[A-Za-z][A-Za-z '&.-]{3,39}", brand) and len(key(brand)) >= 4:
        return brand


def audit(rows, pack, entries, release):
    east = pack['east']
    lon, lat = pack['origin']
    def cell(pos):
        return math.floor((pos[0]-lon)*east/200), math.floor((lat-pos[1])*111195/200)

    w, s, e, n = pack['bounds']
    left, top = cell((w, n))
    right, bottom = cell((e, s))
    cells = {(x, y): Counter() for x in range(left, right+1) for y in range(top, bottom+1)}
    index = list(entries)
    for _, _, pos in entries:
        if cell(pos) in cells:
            cells[cell(pos)]['directory'] += 1
    candidates, brands = [], defaultdict(list)
    for row in rows:
        pos = row['pos']
        if not (w <= pos[0] <= e and s <= pos[1] <= n):
            continue
        counts = cells[cell(pos)]
        counts['scanned'] += 1
        is_open = row.get('operating_status') == 'open'
        counts['open'] += int(is_open)
        kind = (row.get('taxonomy') or {}).get('primary')
        if kind not in PUBLIC.get(row.get('basic_category'), ()) or not .95 <= (row.get('confidence') or 0) <= 1:
            continue
        name = (row.get('names') or {}).get('primary') or ''
        counts['public_high'] += 1
        if name and not duplicate(key(name), pos, entries, east):
            counts['unmatched_high'] += 1
        if not is_open:
            continue
        counts['public_open'] += 1
        sources = provenance(row, release)
        if not sources or not re.fullmatch(r'[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}', row.get('id') or ''):
            continue
        brand = public_brand(row)
        if re.search(r'\b(home|private|clinic|school|residency|apartments?|dr|mr|mrs|temple|hospital|hostel|residential|campus|church|mosque|shelter|housing|university)\b', name, re.I):
            continue
        if brand and brand == name:
            brands[kind, brand].append(pos)
        candidates.append((row, kind, name, sources))

    additions = []
    for row, kind, name, sources in sorted(candidates, key=lambda c: (-c[0]['confidence'], c[0]['id'])):
        pos = row['pos']
        matches = [brand for (category, brand), points in brands.items() if category == kind
                   and (name == brand or name.startswith((brand + ' - ', brand + ' | ')))
                   and any(distance(points[0], p, east) > 150 for p in points)]
        if len(matches) != 1:
            continue
        label = matches[0]
        counts = cells[cell(pos)]
        counts['eligible'] += 1
        if duplicate(key(label), pos, index, east):
            counts['duplicate'] += 1
            continue
        index.append((key(label), '', pos))
        counts['added'] += 1
        additions.append(dict(name=label, kind=kind, pos=pos, id=row['id'], release=release,
                              confidence=row['confidence'], source=sources[''],
                              openReportedBy=sources['/properties/operating_status'], license=LICENSE))
    return cells, additions


def report(cells):
    out = io.StringIO()
    writer = csv.writer(out, lineterminator='\n')
    fields = ['directory', 'scanned', 'open', 'public_high', 'unmatched_high', 'public_open', 'eligible', 'duplicate', 'added']
    writer.writerow(['x', 'z', *fields, 'empty_after'])
    for (x, z), counts in sorted(cells.items()):
        writer.writerow([x, z, *(counts[f] for f in fields), int(not (counts['directory'] or counts['added']))])
    return out.getvalue()


def render(html, additions):
    data = '[\n ' + ',\n '.join(json.dumps(a, separators=(',', ':')) for a in additions) + '\n]'
    text, count = re.subn(r'const overturePlaces=\[.*?\];', lambda _: 'const overturePlaces='+data+';', html, flags=re.S)
    if count != 1:
        raise ValueError('Expected one planner supplement')
    return text


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--release', default=RELEASE)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--write', action='store_true', help='regenerate the report and planner supplement for review')
    mode.add_argument('--check', action='store_true', help='compare the replay with both tracked artifacts')
    args = parser.parse_args()
    if not re.fullmatch(r'\d{4}-\d{2}-\d{2}\.\d+', args.release):
        parser.error('expected YYYY-MM-DD.N')
    pack = json.loads((ROOT / 'public/kachiguda.json').read_text())
    entries = directory()
    files = parts(args.release)
    download = Download()
    with ThreadPoolExecutor(6) as pool:
        chunks = pool.map(lambda part: scan(RemoteFile(download, *part), pack['bounds']), files)
        cells, additions = audit((r for chunk in chunks for r in chunk), pack, entries, args.release)
    totals = sum(cells.values(), Counter())
    print(args.release, len(files), 'parts,', download.bytes, 'bytes,', len(entries), 'base entries', dict(totals))
    print(len(cells), 'cells;', sum(not c['directory'] for c in cells.values()), 'empty before;',
          sum(not (c['directory'] or c['added']) for c in cells.values()), 'empty after')
    csv_text, html = report(cells), HTML.read_text()
    updated = render(html, additions)
    if args.check and (updated != html or csv_text != REPORT.read_text()):
        raise SystemExit('Stale supplement or gap report')
    if args.write:
        REPORT.parent.mkdir(parents=True, exist_ok=True)
        REPORT.write_text(csv_text)
        HTML.write_text(updated)


if __name__ == '__main__':
    main()
