"""Measure street-level photo coverage per lane, direction and 25 m bin.

Reads Mapillary coverage metadata only (points, capture time, heading, 360 flag,
sequence). It never downloads or stores images. Samples: station 0-500 m
(`stationMarket`), way 281764070 (A) and way 28110959 (B).

Sources, in order of preference:
  --token or MAPILLARY_TOKEN  fetch the four z14 public coverage tiles with your
                             own registered Mapillary application token
  --tiles DIR                decode z14 tiles already saved as z-x-y.mvt
Needs shapely; decoding tiles also needs mapbox-vector-tile.
"""
import argparse
import datetime
import gzip
import json
import math
import os
import runpy
from collections import defaultdict
from pathlib import Path
from urllib.request import urlopen

from shapely import LineString, Point
from shapely.ops import substring

ROOT = Path(__file__).resolve().parents[1]
TILES = [(14, 11763, 7387), (14, 11763, 7388), (14, 11764, 7387), (14, 11764, 7388)]
URL = 'https://tiles.mapillary.com/maps/vtp/mly1_public/2/{}/{}/{}?access_token={}'
RADIUS = 150    # decimetres: image within 15 m of the lane centreline
BIN = 250       # decimetres: 25 m
ALIGN = 45      # degrees: heading within this of a lane direction


def samples(data):
    ride = runpy.run_path(str(ROOT / 'tools/ward-network.py'))['ride']
    station = substring(ride((ROOT / 'public/index.html').read_text(), 'stationMarket', data), 0, 5000)
    roads = {r[0]: LineString(r[1]) for r in data['roads']}
    return {'S station 0-500 m': station, 'A way 281764070': roads[281764070], 'B way 28110959': roads[28110959]}


def decode(tiles):
    import mapbox_vector_tile
    for (z, x, y), raw in tiles:
        if raw[:2] == b'\x1f\x8b':
            raw = gzip.decompress(raw)
        layer = mapbox_vector_tile.decode(raw, default_options={'y_coord_down': True}).get('image')
        if not layer:
            continue
        extent = layer.get('extent', 4096)
        for feature in layer['features']:
            if feature['geometry']['type'] != 'Point':
                continue
            px, py = feature['geometry']['coordinates']
            n = 2 ** z
            lon = (x + px / extent) / n * 360 - 180
            lat = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * (y + py / extent) / n))))
            yield lat, lon, feature['properties']


def bearing(line, distance):
    a = line.interpolate(max(distance - 20, 0))
    b = line.interpolate(min(distance + 20, line.length))
    # x is east, y is south in the pack, so north-up compass = atan2(dx, -dy).
    return math.degrees(math.atan2(b.x - a.x, a.y - b.y)) % 360


def gap(a, b):
    return abs((a - b + 180) % 360 - 180)


def measure(points, data, lines):
    lon0, lat0 = data['origin']
    result = {}
    for name, line in lines.items():
        bins = int(math.ceil(line.length / BIN))
        found = {'forward': defaultdict(list), 'reverse': defaultdict(list), 'unaligned': defaultdict(list)}
        for lat, lon, prop in points:
            p = Point((lon - lon0) * data['east'] * 10, (lat0 - lat) * 1111950)
            if line.distance(p) > RADIUS:
                continue
            d = line.project(p)
            heading = bearing(line, d)
            angle = prop.get('compass_angle')
            if prop.get('is_pano'):
                way = ('forward', 'reverse')
            elif angle is not None and gap(angle, heading) <= ALIGN:
                way = ('forward',)
            elif angle is not None and gap(angle, heading + 180) <= ALIGN:
                way = ('reverse',)
            else:
                way = ('unaligned',)
            when = datetime.datetime.fromtimestamp(prop['captured_at'] / 1000, datetime.timezone.utc).date()
            for w in way:
                found[w][min(int(d // BIN), bins - 1)].append((when, prop.get('sequence_id'), bool(prop.get('is_pano'))))
        row = {'length_m': round(line.length / 10), 'bins': bins}
        for w, got in found.items():
            items = [i for v in got.values() for i in v]
            row[w] = {
                'bins_covered': len(got),
                'images': len(items),
                'sequences': len({i[1] for i in items}),
                'panoramas': sum(i[2] for i in items),
                'dates': sorted({str(i[0]) for i in items}),
                'covered': sorted(got),
            }
        result[name] = row
    return result


def render(result, lines, path):
    from PIL import Image, ImageDraw, ImageFont
    font = lambda s: ImageFont.truetype('Arial.ttf', s)
    img = Image.new('RGB', (1240, 700), '#f3f6fa')
    d = ImageDraw.Draw(img)
    d.rectangle((0, 0, 1240, 96), fill='#102238')
    d.text((36, 22), 'Mapillary coverage per 25 m bin and direction · #166', font=font(30), fill='white')
    d.text((36, 62), 'Metadata only, no images. Forward = station westward / along OSM way order. 2027-01-01.', font=font(17), fill='#d9e8f5')
    colour = {'forward': '#1f7a3a', 'reverse': '#2463b0', 'unaligned': '#b8860b'}
    y = 150
    for name, row in result.items():
        d.text((36, y), f"{name} · {row['length_m']} m · {row['bins']} bins", font=font(21), fill='#102238')
        for k, w in enumerate(('forward', 'reverse', 'unaligned')):
            info = row[w]
            yy = y + 38 + k * 34
            d.text((36, yy), w, font=font(16), fill='#38536b')
            step = min(44, 860 // row['bins'])
            for b in range(row['bins']):
                x = 150 + b * step
                d.rectangle((x, yy, x + step - 4, yy + 22), fill=colour[w] if b in info['covered'] else '#dfe5ec')
            dates = info['dates']
            span = dates[0] if len(dates) == 1 else f'{dates[0]} to {dates[-1][5:]}' if dates else 'none'
            note = f"{info['bins_covered']}/{row['bins']} · {info['images']} img · {span}"
            d.text((150 + row['bins'] * step + 14, yy + 2), note, font=font(15), fill='#38536b')
        y += 168
    d.text((36, 650), 'Lanes © OpenStreetMap contributors (ODbL) · coverage points: Mapillary public layer · not a licence to reuse images', font=font(15), fill='#8a3d00')
    img.save(path)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--tiles', type=Path, help='directory of saved z14 .mvt tiles named z-x-y.mvt')
    parser.add_argument('--token', default=os.environ.get('MAPILLARY_TOKEN'), help='your registered Mapillary client token')
    parser.add_argument('--image', type=Path, help='write an original per-bin coverage PNG')
    args = parser.parse_args()
    if args.tiles:
        tiles = [(t, (args.tiles / f'{t[0]}-{t[1]}-{t[2]}.mvt').read_bytes()) for t in TILES]
    elif args.token:
        tiles = [(t, urlopen(URL.format(*t, args.token), timeout=60).read()) for t in TILES]
    else:
        parser.error('give --tiles DIR or a registered token (--token / MAPILLARY_TOKEN)')
    data = json.loads((ROOT / 'public/kachiguda.json').read_text())
    lines = samples(data)
    result = measure(list(decode(tiles)), data, lines)
    print(json.dumps(result, indent=1))
    if args.image:
        render(result, lines, args.image)


if __name__ == '__main__':
    main()
