"""Prepare one reviewed planar wall, offline, against the Kachiguda pack."""
import argparse
import hashlib
import io
import json
import math
import re
from datetime import date
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps
from shapely import Point, Polygon

PACK = Path(__file__).resolve().parents[1] / 'public/kachiguda.json'
LICENSES = {'CC0-1.0': 'https://creativecommons.org/publicdomain/zero/1.0/',
            'CC-BY-4.0': 'https://creativecommons.org/licenses/by/4.0/'}
REVIEWS = {'sourceAndLicense', 'commercialAdaptation', 'redistribution',
           'depictedRights', 'privacy', 'wallMatch', 'flatAndUnobstructed'}


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def number(value):
    return type(value) in (int, float) and math.isfinite(value)


def evidence(source, raw):
    require(set(source) == {'kind', 'item', 'author', 'date', 'license', 'notices',
                            'sha256', 'review'}, 'unexpected or missing source fields')
    for key in ('author', 'item', 'notices', 'date', 'license'):
        text = source[key]
        require(isinstance(text, str) and text.isprintable() and text.strip()
                and text.strip().lower() not in {'unknown', 'anonymous', 'tbd', 'n/a'}, key)
    captured = date.fromisoformat(source['date'])
    require(captured.isoformat() == source['date'] and date(1826, 1, 1) <= captured <= date.today(),
            'invalid capture date')
    require(source['license'] in LICENSES, 'unsupported license')
    if source['kind'] == 'commons-photo':
        require(re.fullmatch(r'https://commons\.wikimedia\.org/wiki/File:[^/?#\s]+\.(?:jpe?g|png)',
                             source['item'], re.ASCII | re.IGNORECASE), 'expected Commons file page')
    else:
        require(source['kind'] == 'synthetic' and source['item'] == 'tools/facade_demo.py',
                'unsupported source')
    review = source['review']
    require(set(review) == REVIEWS and all(review[k] is True for k in REVIEWS), 'incomplete review')
    require(hashlib.sha256(raw).hexdigest() == source['sha256'], 'source digest mismatch')


def locate(pack, job):
    require(job['packTimestamp'] == pack['timestamp'], 'stale pack')
    way, index = job['way'], job['edge']
    matches = [r for i, r, *_ in pack['buildings'] if i == way]
    require(type(way) is int and len(matches) == 1, 'unknown or ambiguous building')
    ring, = matches
    require(type(index) is int and 0 <= index < len(ring)-1, 'edge index')
    a, b = ring[index:index+2]
    poly = Polygon(ring)
    require(poly.is_valid and ring[0] == ring[-1] and a != b and job['edgeDm'] == [a, b],
            'invalid or changed edge')
    lon, lat, heading = job['camera']
    west, south, east, north = pack['bounds']
    require(all(map(number, (lon, lat, heading))) and west <= lon <= east and south <= lat <= north
            and 0 <= heading < 360, 'camera')
    x = (lon-pack['origin'][0])*pack['east']*10
    y = (pack['origin'][1]-lat)*1111950
    dx, dy = (a[0]+b[0])/2-x, (a[1]+b[1])/2-y
    distance = math.hypot(dx, dy)/10
    bearing = math.degrees(math.atan2(dx, -dy)) % 360
    require(1 <= distance <= 50 and abs(math.remainder(heading-bearing, 360)) <= 20,
            'camera range or bearing')
    # In east/south coordinates a positive-area ring runs clockwise on screen.
    left, right = (b, a) if poly.exterior.is_ccw else (a, b)
    cross = (right[0]-left[0])*(y-left[1]) - (right[1]-left[1])*(x-left[0])
    require(cross > 0 and not poly.covers(Point(x, y)), 'camera behind wall')
    return {'packTimestamp': pack['timestamp'], 'way': way, 'edge': index,
            'edgeDm': [a, b], 'leftDm': left, 'rightDm': right,
            'widthM': math.dist(a, b)/10, 'camera': job['camera'],
            'rangeM': distance, 'bearingDeg': bearing, 'credit': pack['source'],
            'copyright': 'https://www.openstreetmap.org/copyright'}


def homography(start, end):
    # Solve output -> input for Pillow's inverse sampler (last coefficient = 1).
    rows = []
    for (x, y), (u, v) in zip(start, end):
        rows.extend([[x, y, 1, 0, 0, 0, -u*x, -u*y],
                     [0, 0, 0, x, y, 1, -v*x, -v*y]])
    return np.linalg.solve(rows, np.ravel(end))


def rectify(image, corners, size):
    require(len(corners) == 4, 'four corners required')
    for x, y in corners:
        require(number(x) and number(y) and 0 <= x <= image.width and 0 <= y <= image.height,
                'corner outside image')
    tl, tr, br, bl = corners
    require(tl[0] < tr[0] and bl[0] < br[0] and tl[1] < bl[1] and tr[1] < br[1], 'corner order')
    for i, (x, y) in enumerate(corners):
        a, b = corners[i-2]
        c, d = corners[i-1]
        require((c-a)*(y-d)-(d-b)*(x-c) >= 64, 'non-convex or tiny patch')
    w, h = size
    matrix = homography([(0, 0), (w, 0), (w, h), (0, h)], corners)
    return image.transform(size, Image.Transform.PERSPECTIVE, matrix, Image.Resampling.BICUBIC)


def prepare(job, raw, output):
    source = job['source']
    evidence(source, raw)
    wall = locate(json.loads(PACK.read_text()), job)
    height = job['heightM']
    require(number(height) and 0.5 <= height <= 100 and job['heightBasis'] in ('estimated', 'measured'),
            'height or basis')
    wall.update(heightM=height, heightBasis=job['heightBasis'])
    scale = min(64, 2048/max(wall['widthM'], height))
    size = tuple(round(scale*m) for m in (wall['widthM'], height))
    require(min(size) >= 8, 'wall too narrow')
    with Image.open(io.BytesIO(raw), formats=('JPEG', 'PNG')) as original:
        require(original.width*original.height <= 40_000_000 and not getattr(original, 'is_animated', False),
                'image size or frames')
        require(original.mode in ('RGB', 'L') and 'transparency' not in original.info,
                'supply a flattened, opaque RGB or grayscale image')
        image = ImageOps.exif_transpose(original).convert('RGB')
        result = rectify(image, job['cornersPx'], size)
    result.info.clear()
    encoded = io.BytesIO()
    result.save(encoded, 'JPEG', quality=95, subsampling=0)
    texture = encoded.getvalue()
    manifest = {'schema': 'devudrive.facade/1', 'wall': wall, 'source': source,
                'licenseUrl': LICENSES[source['license']], 'cornersPx': job['cornersPx'],
                'changes': 'EXIF orientation applied; cropped, perspective rectified, resampled and encoded as RGB JPEG; metadata removed.',
                'texture': {'file': 'wall.jpg', 'sizePx': size, 'sha256': hashlib.sha256(texture).hexdigest(),
                            'uvTL_TR_BR_BL': [[0, 0], [1, 0], [1, 1], [0, 1]]}}
    output.mkdir(exist_ok=False)
    (output/'wall.jpg').write_bytes(texture)
    (output/'manifest.json').write_text(json.dumps(manifest, indent=2, allow_nan=False)+'\n')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('job', type=Path)
    parser.add_argument('image', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    try:
        prepare(json.loads(args.job.read_text()), args.image.read_bytes(), args.output)
    except (OSError, KeyError, TypeError, ValueError, OverflowError, np.linalg.LinAlgError) as error:
        parser.error(str(error))
