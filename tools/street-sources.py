"""Compare public building evidence along the first 500 m from Kacheguda."""
import argparse
import gzip
import json
import runpy
from collections import Counter
from pathlib import Path
from urllib.request import urlopen

from shapely import LineString, Point, Polygon, STRtree
from shapely.ops import substring

ROOT = Path(__file__).resolve().parents[1]
TILE = 'https://storage.googleapis.com/open-buildings-data/v3/points_s2_level_6_gzip_no_header/3bcb_buildings.csv.gz'


def detections(data, zone):
    lon, lat = data['origin']
    east = data['east'] * 10
    xmin, ymin, xmax, ymax = zone.bounds
    with urlopen(TILE, timeout=90) as response:
        if response.status != 200 or response.headers.get('ETag', '').strip('"') != '220f91b17f4dcdd2080d2b2f3f3b904c':
            raise ValueError('Unexpected Open Buildings v3 shard; check version before comparing')
        with gzip.GzipFile(fileobj=response) as rows:
            for row in rows:
                latitude, longitude, _, confidence, _ = row.split(b',')
                y = (lat - float(latitude)) * 1111950
                if ymin <= y <= ymax:
                    x = (float(longitude) - lon) * east
                    if xmin <= x <= xmax and zone.covers(Point(x, y)):
                        yield Point(x, y), float(confidence)


def wall(poly, route):
    # Proxy only: closest edge >= 3 m with a street-side outward normal.
    ring = poly.exterior
    candidates = []
    for i, (a, b) in enumerate(zip(ring.coords, list(ring.coords)[1:])):
        edge = LineString([a, b])
        if edge.length < 30:
            continue
        m = edge.centroid
        p = route.interpolate(route.project(m))
        cross = (b[0]-a[0])*(p.y-m.y) - (b[1]-a[1])*(p.x-m.x)
        if cross and (cross < 0) == ring.is_ccw and p.distance(m) <= 300:
            candidates.append((p.distance(m), i, edge))
    return min(candidates)[2] if candidates else None


def render(route, shapes, walls, points, hits, path):
    from PIL import Image, ImageDraw, ImageFont
    image = Image.new('RGB', (1240, 700), '#102238')
    draw = ImageDraw.Draw(image)

    def label(y, text, size=23):
        draw.text((42, y), text, font=ImageFont.truetype('Arial.ttf', size), fill='white')

    left, top, _, _ = route.bounds

    def project(geom):
        return [(100 + (x-left)*.205, 284 + (y-top)*.205) for x, y in geom.coords]

    label(28, 'Kacheguda  /  500 m west from the station', 36)
    label(88, f'{len(shapes)} OSM footprints in 30 m corridor   /   {len(walls)} candidate edges (orange)   /   north up')
    for shape in shapes:
        draw.polygon(project(shape.exterior), '#395877', '#93afc7')
    for edge in walls:
        draw.line(project(edge), '#ffad51', 5)
    draw.line(project(route), 'white', 4)
    x, y = project(route)[0]
    draw.ellipse((x-7, y-7, x+7, y+7), fill='white')
    label(532, f'{len(points)} Open Buildings v3 points   /   {hits} inside or on footprints (mint)   /   others pink')
    for (point, _), hit in points:
        x, y = project(point)[0]
        draw.ellipse((x-4, y-4, x+4, y+4), fill='#54ffca' if hit else '#ff7eab')
    label(567, 'Point inclusion does not establish a building match, wall visibility or measured height.')
    label(613, '© OpenStreetMap contributors  |  openstreetmap.org/copyright  |  ODbL 1.0', 19)
    label(644, 'Google Open Buildings v3  |  sites.research.google/open-buildings  |  ODbL 1.0  |  cropped and projected', 19)
    image.save(path, quality=95, subsampling=0)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--google', action='store_true', help='stream the public 118 MB Open Buildings shard')
    parser.add_argument('--image', type=Path, help='write comparison JPEG (requires --google)')
    args = parser.parse_args()
    if args.image and not args.google:
        parser.error('--image requires --google')
    data = json.loads((ROOT / 'public/kachiguda.json').read_text())
    ride = runpy.run_path(str(ROOT / 'tools/ward-network.py'))['ride']
    route = substring(ride((ROOT / 'public/index.html').read_text(), 'stationMarket', data), 0, 5000)
    if route.length < 4999.99 or Point(route.coords[0]).distance(Point(30710, -10410)) > 10:
        raise ValueError('Station sample changed')
    zone = route.buffer(300)
    shapes, walls, counts = [], [], Counter()
    for _, ring, _, _, _, meta in data['buildings']:
        poly = Polygon(ring)
        if not zone.intersects(poly):
            continue
        if not poly.is_valid:
            raise ValueError('Invalid footprint in sample')
        shapes.append(poly)
        counts[meta['heightSource']] += 1
        for key in ('building:colour', 'building:material', 'roof:shape', 'roof:colour'):
            counts[key] += bool(meta.get(key))
        edge = wall(poly, route)
        if edge is not None:
            walls.append(edge)
    print(data['timestamp'], len(shapes), 'footprints;', len(walls), 'candidate walls;', dict(counts))
    if args.google:
        tree = STRtree(shapes)
        points = [(item, bool(len(tree.query(item[0], predicate='covered_by'))))
                  for item in detections(data, zone)]
        hits = sum(hit for _, hit in points)
        print(len(points), 'points;', hits, 'covered;', sum(score >= .9 for (_, score), _ in points), 'score >= 0.9')
        if args.image:
            render(route, shapes, walls, points, hits, args.image)


if __name__ == '__main__':
    main()
