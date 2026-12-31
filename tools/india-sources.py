"""Measure street label availability in the public OSM extract, offline."""
import argparse
import json
import runpy
from pathlib import Path

from shapely import LineString, Point, Polygon, union_all
from shapely.ops import substring

ROOT = Path(__file__).resolve().parents[1]


def audit(roads, zone):
    total = primary = telugu = metres = labelled_metres = 0
    gaps = []
    for way, points, name, _, _, _, restricted, _, _, tags in roads:
        if restricted:
            continue
        length = LineString(points).intersection(zone).length / 10
        if not length:
            continue
        total += 1
        metres += length
        primary += bool(name.strip())
        te = tags.get('name:te', '').strip()
        telugu += bool(te)
        if name.strip() or te:
            labelled_metres += length
        else:
            gaps.append((length, way))
    return dict(records=total, primary=primary, telugu=telugu, labelled=total-len(gaps),
                metres=round(metres, 1), labelled_metres=round(labelled_metres, 1),
                missing_way_ids=[way for _, way in sorted(gaps, reverse=True)])


def render(results, timestamp):
    from PIL import Image, ImageDraw, ImageFont
    image = Image.new('RGB', (1200, 550), '#102238')
    draw = ImageDraw.Draw(image)

    def text(y, label, size=26):
        draw.text((50, y), label, font=ImageFont.load_default(size=size), fill='white')

    text(30, 'Kachiguda  /  Street names in the OSM extract', 40)
    text(97, f'{timestamp}    |    Unrestricted records with positive length inside each area', 22)
    for i, (area, row) in enumerate(results.items()):
        y = 163 + i * 136
        count, total = row['labelled'], row['records']
        text(y, f'{area}     /     {count} of {total} labelled     /     {total-count} missing both fields')
        draw.rectangle((50, y+50, 1149, y+82), '#df955d')
        if count:
            draw.rectangle((50, y+50, 49+round(1100*count/total), y+82), '#52dcc0')
    text(435, 'Mint: primary or Telugu name. Orange: review needed. Field presence does not verify accuracy.', 23)
    text(489, '© OpenStreetMap contributors   /   openstreetmap.org/copyright   /   ODbL 1.0', 21)
    image.save(ROOT / 'docs/review/india-sources/coverage.jpg', quality=95, subsampling=0)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--image', action='store_true', help='regenerate review JPEG (Pillow >= 10.1)')
    parser.add_argument('--json', action='store_true', help='include missing way IDs, longest clipped length first')
    args = parser.parse_args()
    data = json.loads((ROOT / 'public/kachiguda.json').read_text())
    ward = union_all([Polygon(shell, holes) for shell, *holes in data['ward']['polygons']])
    ride = runpy.run_path(str(ROOT / 'tools/ward-network.py'))['ride']
    route = substring(ride((ROOT / 'public/index.html').read_text(), 'stationMarket', data), 0, 5000)
    if route.length < 4999.99 or Point(route.coords[0]).distance(Point(30710, -10410)) > 10:
        raise ValueError('Check station route before comparing samples')
    results = {'Station: 500 m ride, 30 m buffer': audit(data['roads'], route.buffer(300)),
               'OSM ward': audit(data['roads'], ward)}
    if any(not row['records'] for row in results.values()):
        raise ValueError('Empty road sample')
    if args.image:
        render(results, data['timestamp'])
    if not args.json:
        for row in results.values():
            row['missing'] = len(row.pop('missing_way_ids'))
    print(json.dumps(dict(source='© OpenStreetMap contributors | https://www.openstreetmap.org/copyright | ODbL 1.0',
                          timestamp=data['timestamp'], relation=data['ward']['id'], areas=results), indent=2))


if __name__ == '__main__':
    main()
