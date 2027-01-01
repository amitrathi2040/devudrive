"""Rebuild Kachiguda one neighbourhood at a time from the reviewed OSM pack (#22).

  python3 tools/neighbourhood.py rank            # 200 m cells by preset-route metres
  python3 tools/neighbourhood.py fit 1           # measure footprint clearance, write fitted widths to the manifest
  python3 tools/neighbourhood.py apply           # apply every manifest to public/kachiguda.json (idempotent)
  python3 tools/neighbourhood.py report 1        # frontage and width tables for review

Works offline on public/kachiguda.json. See docs/neighbourhoods.md.
"""
import argparse
import csv
import json
import subprocess
import sys
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
from shapely import LineString, Point, Polygon, STRtree, box, get_parts, union_all

import kachiguda

ROOT = Path(__file__).resolve().parents[1]
PACK = ROOT / 'public' / 'kachiguda.json'
MANIFEST = ROOT / 'tools' / 'neighbourhoods.json'
CELL = 200
STEP = 2.0


def line(row):
    return LineString([(x / 10, z / 10) for x, z in row[1]])


def footprints(pack, area):
    shapes = [Polygon([(x / 10, z / 10) for x, z in b[1]]) for b in pack['buildings']]
    return [s for s in shapes if s.is_valid and s.intersects(area)]


def preset_routes():
    """Decode the preset rides from public/index.html into pack metres (east, south)."""
    script = r'''const fs=require('fs'),h=fs.readFileSync(process.argv[1],'utf8');
const rides=new Function(h.slice(h.indexOf('const stationStart='),h.indexOf('function routeSnapshot'))+';return localRides')();
const out={};for(const [id,from,to,e] of rides){let c=0,lat=0,lon=0;const p=[];
 const dl=()=>{let n=0,s=0,b;do{b=e.charCodeAt(c++)-63;n|=(b&31)<<s;s+=5}while(b>=32);return n&1?~(n>>1):n>>1};
 while(c<e.length){lat+=dl();lon+=dl();p.push([lon/1e6,lat/1e6])}out[id]={from,to,points:p}}
console.log(JSON.stringify(out))'''
    rides = json.loads(subprocess.check_output(['node', '-e', script, str(ROOT / 'public' / 'index.html')]))
    return {k: dict(v, line=LineString([kachiguda.xy(dict(lon=a, lat=b)) for a, b in v['points']])) for k, v in rides.items()}


def rank(routes):
    metres, users = Counter(), defaultdict(set)
    for rid, r in routes.items():
        path = r['line']
        for s in np.arange(0, path.length, 1.0):
            p = path.interpolate(s)
            cell = (int(p.x // CELL), int(p.y // CELL))
            metres[cell] += 1
            users[cell].add(rid)
    return metres, users


def clearance(path, tree, shapes, reach):
    """Smaller side distance from the centreline to a mapped footprint, every STEP metres."""
    out = []
    for s in np.arange(0, path.length + 1e-9, STEP):
        p, a, b = path.interpolate(s), path.interpolate(max(0, s - .5)), path.interpolate(min(path.length, s + .5))
        dx, dz = b.x - a.x, b.y - a.y
        length = (dx * dx + dz * dz) ** .5
        if not length:
            continue
        nx, nz = -dz / length, dx / length
        sides = []
        for sign in (1, -1):
            ray = LineString([(p.x, p.y), (p.x + sign * nx * reach, p.y + sign * nz * reach)])
            hit = reach
            for j in tree.query(ray, predicate='intersects'):
                hit = min(hit, Point(p.x, p.y).distance(ray.intersection(shapes[j])))
            sides.append(hit)
        out.append(min(sides))
    return out


def fit(pack, hood):
    """Fit class-estimated minor-road widths to mapped footprints. Narrows only; tagged widths and lanes win."""
    rule = hood['rule']
    area = box(*hood['bounds'])
    shapes = footprints(pack, area.buffer(40))
    tree = STRtree(shapes)
    widths, leads = {}, []
    for row in pack['roads']:
        path = line(row)
        if row[8] not in ('class', 'footprints') or row[5] not in rule['kinds'] or not area.contains(path.interpolate(.5, normalized=True)):
            continue
        estimate = hood.get('widths', {}).get(str(row[0]), {}).get('estimate', row[3])
        half = clearance(path, tree, shapes, estimate / 2 + 2)
        if not half:
            continue
        p = float(np.percentile(half, rule['percentile']))
        width = round(max(rule['minWidth'], min(estimate, 2 * (p - rule['margin']))), 2)
        if width <= estimate - rule['minChange']:
            widths[str(row[0])] = dict(width=width, estimate=estimate, clearance=round(p, 2), samples=len(half))
        if p < rule['minWidth'] / 2:
            leads.append(dict(way=row[0], name=row[2], clearance=round(p, 2), closest=round(min(half), 2)))
    return widths, leads


def surfaces_for(rows, region):
    lanes, edges = [], []
    for row in rows:
        path = line(row)
        lanes.append(path.buffer(row[3] / 2, quad_segs=4))
        if row[9].get('sidewalk') != 'no':
            edges.append(path.buffer(row[3] / 2 + (.55 if row[3] < 6 else 1.22), quad_segs=4))
    pavement = union_all(lanes, grid_size=.04).simplify(.14, preserve_topology=True)
    shoulders = union_all(edges, grid_size=.04).difference(pavement).simplify(.12, preserve_topology=True)
    return [list(kachiguda.surfaces(layer.intersection(region).buffer(0))) for layer in (pavement, shoulders)]


def apply(pack, hoods):
    """Set fitted widths and re-surface only triangles inside each neighbourhood's region."""
    changed = 0
    for hood in hoods:
        fitted = {int(k): v for k, v in hood.get('widths', {}).items()}
        rows = [row for row in pack['roads'] if row[0] in fitted]
        if all(row[3] == fitted[row[0]]['width'] and row[8] == 'footprints' for row in rows):
            continue
        area = box(*hood['bounds'])
        reach = union_all([area] + [line(row).buffer(fitted[row[0]]['estimate'] / 2 + 2) for row in rows])
        tri = lambda t: Polygon([(x / 10, z / 10) for x, z in t])
        keep, region = {}, []
        for key in ('asphalt', 'edges'):
            keep[key] = []
            for t in pack[key]:
                shape = tri(t)
                (region.append(shape) if reach.contains(shape.centroid) else keep[key].append(t))
        region = union_all(region, grid_size=.04)
        for row in rows:
            row[3], row[8] = fitted[row[0]]['width'], 'footprints'
        nearby = [row for row in pack['roads'] if line(row).intersects(region.buffer(20))]
        asphalt, edges = surfaces_for(nearby, region)
        pack['asphalt'], pack['edges'] = keep['asphalt'] + asphalt, keep['edges'] + edges
        changed += len(rows)
    return changed


def frontage(pack, hood):
    """Share of each public road's length with a mapped building face within 3 m of either kerb."""
    area = box(*hood['bounds'])
    shapes = footprints(pack, area.buffer(20))
    tree = STRtree(shapes)
    rows = []
    for row in pack['roads']:
        path = line(row).intersection(area)
        if row[6] or path.is_empty or path.length < 10:
            continue
        faced = 0
        for part in get_parts(path):
            for s in np.arange(0, part.length, STEP):
                p = part.interpolate(s)
                if tree.query(p.buffer(row[3] / 2 + 3), predicate='intersects').size:
                    faced += 1
        total = sum(max(1, int(np.ceil(part.length / STEP))) for part in get_parts(path))
        rows.append(dict(way=row[0], name=row[2] or '', kind=row[5], width=row[3], source=row[8],
                         metres=round(path.length), frontage=round(faced / total, 2)))
    return rows


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('command', choices=['rank', 'fit', 'apply', 'report'])
    parser.add_argument('id', nargs='?', type=int)
    parser.add_argument('--pack', type=Path, default=PACK)
    parser.add_argument('--out', type=Path)
    args = parser.parse_args()
    manifest = json.loads(MANIFEST.read_text(encoding='utf-8'))
    hood = next((h for h in manifest if h['id'] == args.id), None)
    pack = json.loads(args.pack.read_text(encoding='utf-8'))
    if args.command == 'rank':
        metres, users = rank(preset_routes())
        for cell, m in metres.most_common(15):
            print(cell, m, ','.join(sorted(users[cell])))
    elif args.command == 'fit':
        metres, users = rank(preset_routes())
        x0, z0, x1, z1 = hood['bounds']
        hood['routes'] = sorted({r for c in users if x0 <= c[0] * CELL < x1 and z0 <= c[1] * CELL < z1 for r in users[c]})
        hood['widths'], hood['alignmentLeads'] = fit(pack, hood)
        MANIFEST.write_text(json.dumps(manifest, indent=1, ensure_ascii=False) + '\n', encoding='utf-8')
        print(f"{hood['name']}: {len(hood['widths'])} widths fitted, {len(hood['alignmentLeads'])} alignment leads")
    elif args.command == 'apply':
        changed = apply(pack, manifest)
        if changed:
            args.pack.write_text(json.dumps(pack, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
        print(f'{changed} road records updated')
    else:
        rows = frontage(pack, hood)
        out = args.out or sys.stdout
        writer = csv.DictWriter(open(out, 'w', newline='') if args.out else out, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)
        sources = Counter(r['source'] for r in rows)
        metres = sum(r['metres'] for r in rows)
        faced = sum(r['metres'] * r['frontage'] for r in rows)
        print(f"{len(rows)} public roads, {metres} m, width sources {dict(sources)}, frontage {faced / metres:.0%}", file=sys.stderr)


if __name__ == '__main__':
    main()
