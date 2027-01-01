"""Compare named OSM features to a pack at its own timestamp. Print aggregates only."""
import argparse
import csv
import json
from collections import Counter, defaultdict
from pathlib import Path

from shapely import LineString, Point, Polygon, union_all

from kachiguda import BOUNDS, ROOT, anchor, named_source, supplement


def cell(point):
    return tuple(int(v // 2000) for v in point)


def category(v):
    t = v['tags']
    if 'shop' in t or 'retail' in (t.get('landuse'), t.get('building')):
        return 'retail'
    if 'hospital' in (t.get('amenity'), t.get('healthcare'), t.get('building')):
        return 'hospital'
    if t.get('amenity') == 'place_of_worship':
        return 'Hindu worship' if t.get('religion') == 'hindu' else 'other worship'
    if t.get('highway') == 'bus_stop':
        return 'bus stop'
    if t.get('place') == 'neighbourhood':
        return 'neighbourhood'
    if t.get('building') in ('apartments','residential') or t.get('landuse') == 'residential':
        return 'residential'
    return 'other'


def audit(data, source, path):
    before = len(data['places'])
    duplicates = supplement(data, source)
    places = {p[5]['id']:p[2] or p[3] for p in data['places'][:before]}
    places.update({f'way/{b[0]}':b[3] or b[5].get('name:te') for b in data['buildings']})
    added = {p[5]['id'] for p in data['places'][before:]}
    cells, groups = defaultdict(Counter), defaultdict(Counter)
    roads = {r[0]:r[2] for r in data['roads']}
    road_names = Counter()
    centre = next(Point(p[:2]) for p in data['places'] if p[2] == 'Chappal Bazaar')
    nearby = Counter()
    for _,ring,*_ in data['buildings']:
        c = cells[cell(Polygon(ring).representative_point().coords[0])]
        c['footprints'] += 1
    for _,line,name,_,_,kind,restricted,*_ in data['roads']:
        if not restricted and kind in ('residential','living_street','service','unclassified','road'):
            shape = LineString(line)
            c = cells[cell(shape.interpolate(.5, normalized=True).coords[0])]
            c['lanes'] += 1
            c['unnamed'] += not name
            if shape.distance(centre) <= 3000:
                nearby['lanes'] += 1
                nearby['unnamed'] += not name
    for v in source:
        typ,t = v['type'],v['tags']
        name = t.get('name:en') or t.get('name') or t.get('name:te')
        if typ == 'way' and v['id'] in roads:
            road_names['source'] += 1
            road_names['packed'] += roads[v['id']] == name
            continue
        point = anchor(v)
        if point is None:
            continue
        key = v['id'] if typ == 'node' else f"{typ}/{v['id']}"
        status = ('packed' if places.get(key) == name else 'added' if key in added else
                  'duplicate' if key in duplicates else 'excluded')
        group = 'building way' if typ == 'way' and 'building' in t else typ
        if centre.distance(Point(point)) <= 3000:
            nearby[status] += 1
        for counts in (groups['total'], groups[group], groups[category(v)], cells[cell(point)]):
            counts['source'] += 1
            counts[status] += 1
    print(f"{data['timestamp']} | {len(source)} raw | {before} -> {len(data['places'])} places")
    print('Named road ways:', dict(road_names))
    print('Chappal Bazaar / 300 m:', dict(nearby))
    fields = ['source','packed','added','duplicate','excluded']
    print('feature'.ljust(18), *[k.rjust(10) for k in fields])
    for key,counts in sorted(groups.items()):
        print(key.ljust(18), *[str(counts[k]).rjust(10) for k in fields])
    if path:
        with path.open('w', newline='') as f:
            writer = csv.writer(f, lineterminator='\n')
            writer.writerow(['east','south','footprints','lanes','unnamed',*fields])
            for (x,z),counts in sorted(cells.items()):
                writer.writerow([x,z,*[counts[k] for k in ['footprints','lanes','unnamed',*fields]]])
    print('Cells with additions:', sum(bool(c['added']) for c in cells.values()))
    print('Lane cells without packed names before/after:',
          *[sum(bool(c['lanes']) and not (c['packed'] or (after and c['added'])) for c in cells.values())
            for after in (False, True)])
    return data['places'][before:]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--pack', type=Path, default=ROOT/'public/kachiguda.json')
    parser.add_argument('--csv', type=Path)
    parser.add_argument('--output', type=Path, help='write supplemented pack without remeshing')
    args = parser.parse_args()
    data = json.loads(args.pack.read_text())
    if tuple(data['bounds']) != BOUNDS:
        parser.error('Expected local bake bounds')
    additions = audit(data, named_source(data['timestamp']), args.csv)
    if args.output:
        ward = union_all([Polygon(shell, holes) for shell,*holes in data['ward']['polygons']])
        coverage = data['coverage']
        for x,z,*_ in additions:
            if ward.covers(Point(x,z)):
                key = '%d,%d' % cell((x,z))
                coverage['cells'].setdefault(key, dict.fromkeys(coverage['totals'],0))['places'] += 1
                coverage['totals']['places'] += 1
        print('Ward:', coverage['totals'])
        args.output.write_text(json.dumps(data, ensure_ascii=False, separators=(',',':')), encoding='utf-8')


if __name__ == '__main__':
    main()
