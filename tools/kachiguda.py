"""Bake a small local OpenStreetMap extract for Devu Drive. Requires Shapely 2.1+."""
import argparse
import json
import math
import re
import time
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from shapely import LineString, Point, Polygon, STRtree, box, get_parts, union_all, constrained_delaunay_triangles, polygonize

ROOT = Path(__file__).resolve().parents[1]
# Buffered local extent, not a suburb boundary. See docs/abids.md.
BOUNDS = (78.465, 17.376, 78.509, 17.403)
ORIGIN = (78.47, 17.38)
EAST = 111195 * math.cos(math.radians(17.39))
NORTH = 111195
# Mode permissions and vertical identity. A shared coordinate is not a junction across layers.
ACCESS = ('access', 'foot', 'bicycle', 'inline_skates', 'vehicle', 'bus', 'layer', 'level', 'bridge', 'tunnel')
WIDTH = {'trunk': 12, 'primary': 10, 'secondary': 8, 'tertiary': 6.8,
         'residential': 5.4, 'living_street': 4.2, 'service': 4.2, 'unclassified': 5, 'road': 5}


# Per-neighbourhood widths fitted to mapped footprints (#22, tools/neighbourhood.py). Tagged widths and lanes win.
FITTED = {int(way): fit for hood in json.loads((Path(__file__).with_name('neighbourhoods.json')).read_text(encoding='utf-8'))
          for way, fit in hood.get('widths', {}).items()}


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


def request_osm(query):
    request = Request('https://overpass-api.de/api/interpreter?' + urlencode({'data': query}),
                      headers={'User-Agent': 'DevuDrive/1.0 (github.com/amitrathi2040/devudrive)'})
    for attempt in range(5):
        try:
            with urlopen(request, timeout=120) as response:
                data = json.load(response)
            if data.get('remark') or not data.get('elements'):
                raise ValueError(data.get('remark') or 'Empty Overpass response')
            return data
        except (URLError, TimeoutError, ValueError) as error:
            if attempt == 4 or (isinstance(error, HTTPError) and error.code < 500 and error.code != 429):
                raise
            time.sleep(5 * 2**attempt)


def multipolygon(record):
    def rings(role):
        lines = [LineString([xy(p) for p in m['geometry']]) for m in record['members']
                 if m['type'] == 'way' and m['role'] == role]
        return union_all(list(get_parts(polygonize(lines)))) if lines else Polygon()
    return rings('outer').difference(rings('inner'))


def boundary(relation):
    data = request_osm(f'[out:json][timeout:25];rel({relation});out geom;')
    record = data['elements'][0]
    area = multipolygon(record)
    if not area.is_valid or area.is_empty:
        raise ValueError('Ward boundary is incomplete')
    return record['tags']['name'], area, data['osm3s']['timestamp_osm_base']


def named_source(timestamp):
    w,s,e,n = BOUNDS
    return request_osm(f'''[out:json][date:"{timestamp}"][timeout:90][bbox:{s},{w},{n},{e}];
        (nw[name];nw["name:en"];nw["name:te"];rel[type=multipolygon][name];);out geom;''')['elements']


# Supplement the existing shop/amenity/highway/place nodes and named building
# ways. No generic name-only pins, private residences or transport track stops.
PUBLIC = {
    'amenity': {'college','school','hospital','place_of_worship','public_building','cinema',
                'post_office','courthouse','driver_training','parking','marketplace','bus_station'},
    'healthcare': {'blood_bank','centre','hospital'},
    'tourism': {'hotel','hostel','guest_house','museum','attraction'},
    'leisure': {'park','pitch','stadium','garden','playground','sports_centre','swimming_pool'},
    'landuse': {'retail','recreation_ground','community_centre'},
    'office': {'government','educational_institution','courier'},
    'historic': {'memorial','monument','castle'},
    'railway': {'station'},
    'building': {'college','university','hospital','retail','temple'},
}


def public_kind(t):
    if t.get('access') in ('no','private') or t.get('building') in ('house','detached','bungalow'):
        return None
    if t.get('shop') not in (None,'no','vacant'):
        return t['shop']
    if t.get('bus') == 'yes' and t.get('public_transport') == 'station':
        return 'bus_station'
    if t.get('junction') and not t.get('highway'):
        return 'junction'
    if set(t) <= {'name','name:te','name:en'} and re.search(r'\b(jn|junction|x roads)$', t.get('name',''), re.I):
        return 'landmark'
    if t.get('landuse') == 'residential' or t.get('building') == 'apartments':
        if re.search(r'\b(apartments|towers|quarters|colony|enclave|residency|villas)\b', t.get('name',''), re.I):
            return 'residential'
    return next((t[key] for key, values in PUBLIC.items() if t.get(key) in values), None)


def anchor(v):
    if v['type'] == 'node':
        return pack([xy(v)])[0]
    if v['type'] == 'relation':
        shape = multipolygon(v)
    else:
        pts = [xy(p) for p in v['geometry']]
        if len(pts) < 4 or pts[0] != pts[-1]:
            return None
        shape = Polygon(pts)
    if shape.is_empty or not shape.is_valid:
        return None
    x,z = pack(shape.representative_point().coords)[0]
    if shape.contains(Point(x/10,z/10)):
        return [x,z]


def supplement(result, source):
    # Identity is per OSM type. Area anchors are not tenants or entrances.
    seen = {p[5]['id'] for p in result['places']}
    ways = {row[0] for key in ('buildings','roads') for row in result[key]}
    by_name = {}
    for x,z,name,_,kind,_ in result['places']:
        by_name.setdefault(name.casefold(), []).append((x,z,kind))
    duplicates = set()
    for v in sorted(source, key=lambda v: (v['type'], v['id'])):
        typ, t = v['type'], v['tags']
        if typ == 'way' and v['id'] in ways:
            continue
        key = v['id'] if typ == 'node' else f"{typ}/{v['id']}"
        name = t.get('name:en') or t.get('name') or t.get('name:te')
        kind = public_kind(t)
        if key in seen or not name or not kind or (kind == 'landmark' and typ != 'node'):
            continue
        point = anchor(v)
        if point is None:
            continue
        w,s,e,n = BOUNDS
        if not ((w-ORIGIN[0])*EAST <= point[0]/10 <= (e-ORIGIN[0])*EAST and
                (ORIGIN[1]-n)*NORTH <= point[1]/10 <= (ORIGIN[1]-s)*NORTH):
            continue
        matches = by_name.setdefault(name.casefold(), [])
        if typ == 'way' and matches:
            area = Polygon([xy(p) for p in v['geometry']])
            if any((other == kind or (kind == 'residential' and other == 'neighbourhood'))
                   and area.covers(Point(x/10,z/10)) for x,z,other in matches):
                duplicates.add(key)
                continue
        result['places'].append([*point,name,t.get('name:te',''),kind,dict(id=key,business=False)])
        matches.append((*point,kind))
        seen.add(key)
    return duplicates


def enrich(result, area):
    # Only attach a POI to an unambiguous containing building. Never guess across a street.
    shapes = [Polygon([(x/10, z/10) for x, z in row[1]]) for row in result['buildings']]
    tree = STRtree(shapes)
    cells = {}
    def cell(p):
        key = f'{math.floor(p.x/200)},{math.floor(p.y/200)}'
        return cells.setdefault(key, dict(buildings=0, named=0, height=0, colour=0, uses=0, places=0, roads=0, widths=0))
    for place in result['places']:
        x,z,name,te,kind,meta = place
        point = Point(x/10,z/10)
        if area.covers(point):
            cell(point)['places'] += 1
        if not meta['business'] or not name:
            continue
        hits = tree.query(point, predicate='within')
        if len(hits) == 1:
            row = result['buildings'][hits[0]]
            meta['building'] = row[0]
            row[5].setdefault('occupants', []).append([name,te,kind,meta['id']])
    for row, shape in zip(result['buildings'], shapes):
        p = shape.representative_point()
        if not area.covers(p):
            continue
        c = cell(p)
        c['buildings'] += 1
        c['named'] += bool(row[3] or row[5].get('occupants'))
        c['height'] += bool(row[2])
        c['colour'] += bool(row[5].get('building:colour'))
        c['uses'] += bool(row[5].get('use') or row[5].get('occupants') or row[4] != 'yes')
    for row in result['roads']:
        line = LineString([(x/10,z/10) for x,z in row[1]]).intersection(area)
        if line.length <= 0:
            continue
        c = cell(line.interpolate(.5, normalized=True))
        c['roads'] += 1
        c['widths'] += row[8] == 'width'
    result['coverage'] = {'cellMetres':200, 'cells':cells,
                          'totals':{key:sum(c[key] for c in cells.values()) for key in next(iter(cells.values()))}}


def neighborhood(timestamp):
    # Full ways can occur in multiple tiles. Deduplicate before clipping and meshing.
    elements = {}
    w,s,e,n = BOUNDS
    for j in range(3):
        for i in range(5):
            bbox = (s+j*(n-s)/3, w+i*(e-w)/5, s+(j+1)*(n-s)/3, w+(i+1)*(e-w)/5)
            bounds = ','.join(f'{v:.6f}' for v in bbox)
            query = f'''[out:json][date:"{timestamp}"][timeout:60][bbox:{bounds}];
            (way[building];way[highway];way[railway];way[barrier];way[amenity];way[shop];
            node[highway];node[barrier];node[shop];node[amenity];node[name];);out geom;'''
            for v in request_osm(query)['elements']:
                elements[v['type'], v['id']] = v
            print(bounds, len(elements), flush=True)
    if len(elements) < 3000:
        raise ValueError('Incomplete neighborhood data')
    return [elements[key] for key in sorted(elements)]


def extract(relation, output):
    ward_name, area, timestamp = boundary(relation)
    w,s,e,n = BOUNDS
    clip = box((w-ORIGIN[0])*EAST, (ORIGIN[1]-n)*NORTH, (e-ORIGIN[0])*EAST, (ORIGIN[1]-s)*NORTH)
    if not clip.covers(area):
        raise ValueError('Ward outside local extent')
    result = dict(source='© OpenStreetMap contributors · ODbL 1.0', timestamp=timestamp,
                  bounds=[w,s,e,n], east=EAST, origin=ORIGIN, buildings=[], roads=[], paths=[], rail=[], places=[], gates=[], openGates=[],
                  ward=dict(id=relation, name=ward_name, sqKm=round(area.area/1e6,3),
                            polygons=[[pack(ring.coords) for ring in [part.exterior,*part.interiors]] for part in get_parts(area)]))
    lanes, edges = [], []
    for v in neighborhood(timestamp):
        t = v.get('tags', {})
        name = t.get('name:en') or t.get('name') or ''
        kind = t.get('highway', '')
        if v['type'] == 'node':
            if t.get('barrier') in ('gate', 'lift_gate'):
                # access=yes/permissive gates are open to the public; keep them visible but passable (#138).
                result['openGates' if t.get('access') in ('yes', 'permissive') else 'gates'].append(pack([xy(v)])[0])
            if name and (t.get('shop') or t.get('amenity') or kind or t.get('place')) or kind == 'traffic_signals':
                result['places'].append([*pack([xy(v)])[0], name, t.get('name:te', ''), kind or t.get('shop') or t.get('amenity') or t.get('place'),
                                         dict(id=v['id'],business=bool(t.get('shop') or t.get('amenity') in ('cafe','restaurant','bank','pharmacy','fast_food','cinema','clinic','hospital','school','college','place_of_worship')))])
            continue
        pts = [xy(p) for p in v.get('geometry', []) if p]
        if len(pts) < 2:
            continue
        if 'building' in t and len(pts) >= 4 and pts[0] == pts[-1]:
            shape = Polygon(pts)
            if shape.is_valid and shape.area > 2:
                height = number(t.get('height')) or 3.2 * (number(t.get('building:levels')) or 0)
                meta = {k:t[k] for k in ('building:colour','building:material','roof:colour','roof:shape','name:te','religion') if k in t}
                meta['use'] = t.get('shop') or t.get('amenity') or t.get('building:use') or ''
                meta['heightSource'] = 'height' if number(t.get('height')) else 'levels' if height else 'unknown'
                result['buildings'].append([v['id'], pack(pts), round(height, 1), name, t['building'],meta])
            continue
        for line in get_parts(LineString(pts).intersection(clip)):
            if line.geom_type != 'LineString' or line.length < .2:
                continue
            coords = pack(line.coords)
            if t.get('railway') in ('rail', 'platform'):
                result['rail'].append([t['railway'], coords]); continue
            if kind in ('footway','steps','path','pedestrian','cycleway'):
                keep = ACCESS + ('surface', 'footway', 'crossing', 'indoor')
                result['paths'].append([kind, coords, {k:t[k] for k in keep if k in t}]); continue
            if kind.removesuffix('_link') not in WIDTH:
                continue
            oneway = t.get('oneway') in ('yes','1','-1') or t.get('junction') == 'roundabout'
            measured, count = number(t.get('width')), number(t.get('lanes'))
            width = measured or (count * 3.15 if count else WIDTH[kind.removesuffix('_link')] * (.78 if oneway else 1))
            width = round(max(3.2, min(width, 18)), 2)
            fitted = None if measured or count else FITTED.get(v['id'])
            if fitted:
                width = fitted['width']
            private = t.get('access') in ('private','no') or t.get('motor_vehicle') in ('private','no')
            if t.get('oneway') == '-1':
                coords.reverse()
            attrs = {k:t[k] for k in ('surface','sidewalk','name:te','name:hi','lit','lanes','oneway')+ACCESS if k in t}
            result['roads'].append([v['id'], coords, name, width, int(oneway), kind, int(private), t.get('maxspeed',''), 'width' if measured else 'lanes' if count else 'footprints' if fitted else 'class',attrs])
            lanes.append(line.buffer(width/2, quad_segs=4))
            if t.get('sidewalk') != 'no':
                edges.append(line.buffer(width/2 + (.55 if width < 6 else 1.22), quad_segs=4))
    # Joining all carriageways before triangulation leaves open, continuous junctions.
    pavement = union_all(lanes, grid_size=.04).simplify(.14, preserve_topology=True)
    shoulders = union_all(edges, grid_size=.04).difference(pavement).simplify(.12, preserve_topology=True)
    result['asphalt'] = list(surfaces(pavement))
    result['edges'] = list(surfaces(shoulders))
    supplement(result, named_source(timestamp))
    print(result['timestamp'], {k:len(v) for k,v in result.items() if isinstance(v,list)})
    enrich(result,area)
    print(ward_name, result['ward']['sqKm'], result['coverage']['totals'])
    output.write_text(json.dumps(result, ensure_ascii=False, separators=(',',':')), encoding='utf-8')


if __name__ == '__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--relation',type=int,default=7866628,help='OSM ward relation in the Hyderabad area')
    parser.add_argument('--output',type=Path,default=ROOT / 'public' / 'kachiguda.json')
    args=parser.parse_args()
    extract(args.relation,args.output)
