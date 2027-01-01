"""Audit public 2023 Open Buildings Temporal block context, never individual roofs."""
import argparse
import io
import json
import runpy
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.request import Request, urlopen

import numpy as np
import tifffile
from pyproj import Transformer
from shapely import LineString, Point, contains_xy
from shapely.ops import substring

ROOT = Path(__file__).resolve().parents[1]
BASE = 'https://storage.googleapis.com/open-buildings-temporal-data/v1/geotiffs/3bcbc_2023_06_30/'
# All four intersecting objects in v1/manifests/3b_EPSG_32644_2023_06_30.json
TILES = {'YfYkRm-FZQI': 1730367144546486, 'AiQBORYndr0': 1730367145037967,
         '8qaURWYP6Fk': 1730367146061442, 'STyYkWz8XGA': 1730367146910022}


def fetch(url, start, size):
    end = start + size - 1
    with urlopen(Request(url, headers={'Range': f'bytes={start}-{end}'}), timeout=45) as r:
        if r.status != 206 or not r.headers.get('Content-Range', '').startswith(f'bytes {start}-{end}/'):
            raise ValueError('Expected exact partial response')
        data = r.read(size + 1)
        if len(data) != size:
            raise ValueError('Incomplete or oversized response')
        return data


def sample(east, north):
    result = np.full((2, east.size), np.nan, dtype='f4')
    seen = np.zeros(east.size, dtype=bool)
    total = 0
    for key, generation in TILES.items():
        url = f'{BASE}tile_{key}.tif?generation={generation}'
        header = fetch(url, 0, 65536)
        total += len(header)
        with tifffile.TiffFile(io.BytesIO(header)) as tif:
            p = tif.pages[0]
            geo = p.geotiff_tags
            if (p.shape != (3, 25000, 25000) or (p.tilewidth, p.tilelength) != (512, 512)
                    or geo['ProjectedCSTypeGeoKey'] != 32644 or tuple(geo['ModelPixelScale'][:2]) != (.5, .5)
                    or p.nodata != -99 or 'sample="1" role="description">building_height' not in p.tags[42112].value
                    or 'sample="2" role="description">building_presence' not in p.tags[42112].value):
                raise ValueError('Unexpected grid or bands')
            x0, y0 = geo['ModelTiepoint'][3:5]
            col = np.floor((east-x0)*2).astype(int)
            row = np.floor((y0-north)*2).astype(int)
            ids = np.flatnonzero((col >= 0) & (col < p.imagewidth) & (row >= 0) & (row < p.imagelength))
            if seen[ids].any():
                raise ValueError('Overlapping tiles')
            seen[ids] = True
            # 49 x 49 compressed blocks per separate band, including padded edges.
            block = row[ids]//512 * 49 + col[ids]//512
            jobs = [(b + band*49**2, ids[block == b]) for b in np.unique(block) for band in (1, 2)]
            total += sum(p.databytecounts[i] for i, _ in jobs)
            if total > 192*1024**2 or len(jobs) > 600:
                raise ValueError('Range budget exceeded')

            def read(job):
                i, points = job
                raw = fetch(url, p.dataoffsets[i], p.databytecounts[i])
                values = p.decode(raw, i)[0].reshape(512, 512)
                result[i//49**2-1, points] = values[row[points] % 512, col[points] % 512]

            # Initialize the TIFF decoder before sharing it across workers.
            _ = p.decode
            with ThreadPoolExecutor(6) as pool:
                list(pool.map(read, jobs))
    if not seen.all():
        raise ValueError('Missing tile coverage')
    print(f'{total} bytes in bounded ranges | Google Open Buildings Temporal v1 / June 2023')
    return result


def corridors(data):
    ride = runpy.run_path(str(ROOT / 'tools/ward-network.py'))['ride']
    route = substring(ride((ROOT / 'public/index.html').read_text(), 'stationMarket', data), 0, 5000)
    if route.length < 4999.99 or Point(route.coords[0]).distance(Point(30710, -10410)) > 10:
        raise ValueError('Station sample changed')
    yield 'Station 0-500 m', route
    node = next(Point(r[:2]) for r in data['places'] if r[-1].get('id') == 2935028744)
    lanes = {r[0]: LineString(r[1]) for r in data['roads'] if not r[2] and r[5] == 'residential'}
    nearest = sorted((line.distance(node), way) for way, line in lanes.items() if line.length >= 800)
    for way in dict.fromkeys([i for _, i in nearest[:2]] + [28110958, 142301215]):
        line = lanes[way]
        yield f'{way} ({line.distance(node)/10:.0f} m)', line


def summary(label, height, presence):
    missing = (height == -99) | (presence == -99) | ~np.isfinite(height) | ~np.isfinite(presence)
    positive = ~missing & (height > 0)
    selected = height[positive & (presence >= .5)]
    spread = 'n/a'
    if selected.size:
        spread = ' / '.join(f'{q:.1f}' for q in np.percentile(selected, [25, 50, 75]))
    strict = np.count_nonzero(positive & (presence >= .8))
    return (f'{label:23} {height.size:7} {missing.sum():6} {np.count_nonzero(~missing & (height <= 0)):7}'
            f' {selected.size:7} {strict:7}   {spread}')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--image', type=Path, help='render the output table as PNG')
    args = parser.parse_args()
    data = json.loads((ROOT / 'public/kachiguda.json').read_text())
    west, south, east, north = data['bounds']
    lon, lat = data['origin']
    x, y = np.meshgrid(np.arange((west-lon)*data['east']+2.5, (east-lon)*data['east'], 5),
                       np.arange((lat-north)*111195+2.5, (lat-south)*111195, 5))
    x, y = x.ravel(), y.ravel()
    project = Transformer.from_crs(4326, 32644, always_xy=True)
    zones = list(corridors(data))
    h, p = sample(*project.transform(lon+x/data['east'], lat-y/111195))
    rows = ['Zone (gap to node)        sites  NA     <=0     >=.5    >=.8    Q1 / Q2 / Q3 m',
            summary('Full pack', h, p)]
    for label, line in zones:
        inside = contains_xy(line.buffer(300), x*10, y*10)
        rows.append(summary(label, h[inside], p[inside]))
    print('\n'.join(rows))
    if args.image:
        from PIL import Image, ImageDraw, ImageFont
        image = Image.new('RGB', (1320, 510), '#102238')
        draw = ImageDraw.Draw(image)
        lines = ['Kachiguda | 5 m samples, 30 m corridors | Chappal Bazaar node 2935028744', *rows,
                 'Positive height at presence >=.5 or >=.8; quartiles at >=.5. Block context only.',
                 'Google Open Buildings Temporal 2023 (CC BY 4.0), adapted; (c) OSM contributors (ODbL)']
        for i, text in enumerate(lines):
            draw.text((30, 24+46*i), text, font=ImageFont.load_default(size=22) if i == 0 else
                      ImageFont.truetype('Menlo.ttc', 23), fill='#72dfce' if i in (0, 1) else 'white')
        image.save(args.image)


if __name__ == '__main__':
    main()
