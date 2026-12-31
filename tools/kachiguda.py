"""Bake a small local OpenStreetMap extract for Devu Drive. Requires Shapely 2.1+."""
import json
import math
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from shapely import LineString, Polygon, box, get_parts, union_all, constrained_delaunay_triangles

ROOT = Path(__file__).resolve().parents[1]
BOUNDS = (78.472, 17.3867, 78.502, 17.394)
ORIGIN = (78.47, 17.38)
EAST = 111195 * math.cos(math.radians(17.39))
NORTH = 111195
WIDTH = {'trunk': 12, 'primary': 10, 'secondary': 8, 'tertiary': 6.8,
         'residential': 5.4, 'living_street': 4.2, 'service': 4.2, 'unclassified': 5, 'road': 5}


def xy(p):
    return ((p['lon'] - ORIGIN[0]) * EAST, (ORIGIN[1] - p['lat']) * NORTH)


def pack(coords):
    return [[round(x * 10), round(y * 10)] for x, y in coords]


def number(v):
    try:
        n = float(str(v).strip().removesuffix(' m'))
        return n if math.isfinite(n) and n > 0 else None
    except ValueError:
        return None


def surfaces(area):
    for poly in get_parts(area):
        if poly.geom_type != 'Polygon' or poly.area < .05:
            continue
        for triangle in get_parts(constrained_delaunay_triangles(poly)):
            yield pack(list(triangle.exterior.coords)[:3])


def extract():
    w, s, e, n = BOUNDS
    query = f'''[out:json][timeout:45][bbox:{s},{w},{n},{e}];
    (way[building];way[highway];way[railway];way[barrier];way[amenity];
    node[highway];node[barrier];node[shop];node[amenity];node[name];);out geom;'''
    request = Request('https://overpass-api.de/api/interpreter?' + urlencode({'data': query}),
                      headers={'User-Agent': 'DevuDrive/1.0 (github.com/amitrathi2040/devudrive)'})
    with urlopen(request, timeout=70) as response:
        data = json.load(response)
    if data.get('remark') or len(data['elements']) < 3000:
        raise ValueError('Incomplete Overpass response')
    clip = box((w-ORIGIN[0])*EAST, (ORIGIN[1]-n)*NORTH, (e-ORIGIN[0])*EAST, (ORIGIN[1]-s)*NORTH)
    result = dict(source='© OpenStreetMap contributors · ODbL 1.0', timestamp=data['osm3s']['timestamp_osm_base'],
                  bounds=BOUNDS, east=EAST, origin=ORIGIN, buildings=[], roads=[], paths=[], rail=[], places=[], gates=[])
    lanes, edges = [], []
    for v in data['elements']:
        t = v.get('tags', {})
        name = t.get('name:en') or t.get('name') or ''
        kind = t.get('highway', '')
        if v['type'] == 'node':
            if t.get('barrier') in ('gate', 'lift_gate'):
                result['gates'].append(pack([xy(v)])[0])
            if name and (t.get('shop') or t.get('amenity') or kind or t.get('place')) or kind == 'traffic_signals':
                result['places'].append([*pack([xy(v)])[0], name, t.get('name:te', ''), kind or t.get('shop') or t.get('amenity') or t.get('place')])
            continue
        pts = [xy(p) for p in v.get('geometry', []) if p]
        if len(pts) < 2:
            continue
        if 'building' in t and len(pts) >= 4 and pts[0] == pts[-1]:
            shape = Polygon(pts)
            if shape.is_valid and shape.area > 2:
                height = number(t.get('height')) or 3.2 * (number(t.get('building:levels')) or 0)
                result['buildings'].append([v['id'], pack(pts), round(height, 1), name, t['building']])
            continue
        for line in get_parts(LineString(pts).intersection(clip)):
            if line.geom_type != 'LineString' or line.length < .2:
                continue
            coords = pack(line.coords)
            if t.get('railway') in ('rail', 'platform'):
                result['rail'].append([t['railway'], coords]); continue
            if kind in ('footway','steps','path','pedestrian','cycleway'):
                result['paths'].append([kind, coords]); continue
            if kind.removesuffix('_link') not in WIDTH:
                continue
            oneway = t.get('oneway') in ('yes','1','-1') or t.get('junction') == 'roundabout'
            measured, count = number(t.get('width')), number(t.get('lanes'))
            width = measured or (count * 3.15 if count else WIDTH[kind.removesuffix('_link')] * (.78 if oneway else 1))
            width = round(max(3.2, min(width, 18)), 2)
            private = t.get('access') in ('private','no') or t.get('motor_vehicle') in ('private','no')
            result['roads'].append([v['id'], coords, name, width, int(oneway), kind, int(private), t.get('maxspeed',''), 'width' if measured else 'lanes' if count else 'class'])
            lanes.append(line.buffer(width/2, quad_segs=4))
            if t.get('sidewalk') != 'no':
                edges.append(line.buffer(width/2 + (.55 if width < 6 else 1.22), quad_segs=4))
    # Joining all carriageways before triangulation leaves open, continuous junctions.
    pavement = union_all(lanes, grid_size=.04).simplify(.14, preserve_topology=True)
    shoulders = union_all(edges, grid_size=.04).difference(pavement).simplify(.12, preserve_topology=True)
    result['asphalt'] = list(surfaces(pavement))
    result['edges'] = list(surfaces(shoulders))
    print(result['timestamp'], {k:len(v) for k,v in result.items() if isinstance(v,list)})
    output = ROOT / 'public' / 'kachiguda.json'
    output.write_text(json.dumps(result, ensure_ascii=False, separators=(',',':')), encoding='utf-8')


if __name__ == '__main__':
    extract()
