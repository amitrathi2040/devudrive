"""Offline Ward 80 audit. Coordinates stay in packed decimetres throughout."""
import argparse
import heapq
import json
import math
import re
from collections import Counter, defaultdict
from pathlib import Path

from shapely import LineString, Point, Polygon, STRtree, union_all
from shapely.ops import substring

ROOT = Path(__file__).resolve().parents[1]


def ride(html, name, data):
    # Decode the checked-in polyline6 independently of the browser.
    encoded = re.search(r"\['" + name + r"',.*?,.*?,'(.*?)',", html)[1]
    chars = iter(encoded.replace('\\\\', '\\'))

    def delta(first):
        value, shift, b = 0, 0, ord(first) - 63
        while b >= 32:
            value |= (b & 31) << shift
            shift += 5
            b = ord(next(chars)) - 63
        value |= b << shift
        return ~(value >> 1) if value & 1 else value >> 1

    lon = lat = 0
    x, y = data['origin']
    points = []
    for first in chars:
        lat += delta(first)
        lon += delta(next(chars))
        points.append(((lon / 1e6 - x) * data['east'] * 10, (y - lat / 1e6) * 1111950))
    return LineString(points)


def reachable(graph, start):
    seen, stack = {start}, [start]
    while stack:
        for node in graph[stack.pop()] - seen:
            seen.add(node)
            stack.append(node)
    return seen


def network(roads, gates, start, report=None):
    forward, backward = defaultdict(set), defaultdict(set)
    segments = []
    for way, points, _, _, one, _, restricted, *rest in roads:
        if restricted:
            continue
        for a, b in zip(points, points[1:]):
            if a == b or a in gates or b in gates:
                continue
            forward[a].add(b)
            backward[b].add(a)
            if not one:  # -1 was reversed during packing
                forward[b].add(a)
                backward[a].add(b)
            segments.append((way, a, b, one))
    out, back = reachable(forward, start), reachable(backward, start)
    if report is not None:
        segments = report
    counts = Counter()
    for _, a, b, one in segments:
        enter = a in out or (not one and b in out)
        leave = b in back or (not one and a in back)
        counts[['neither', 'out only', 'return only', 'both'][enter + 2 * leave]] += 1
    print(len(segments), 'open segments:', dict(counts))
    return segments, out, back


def inspect_crossings(roads, lines, ward):
    tree = STRtree(lines)
    for i, line in enumerate(lines):
        for j in sorted(tree.query(line, predicate='crosses')):
            if j <= i:
                continue
            a, b = roads[i], roads[j]
            crossing = line.intersection(lines[j])
            for p in getattr(crossing, 'geoms', [crossing]):
                if not ward.covers(p) or (p.coords[0] in a[1] and p.coords[0] in b[1]):
                    continue
                levels = [r[-1].get('layer', '0') for r in (a, b)]
                print('unjoined crossing', a[0], b[0], p, 'layers', levels)


def check_route(name, route, segments, gates, buildings, required_turn=None):
    # Both ends must lie on one directed segment; adjacent matches must join.
    matches = {}
    for i, (a, b) in enumerate(zip(route.coords, list(route.coords)[1:])):
        options = {}
        for way, u, v, one in segments:
            line = LineString([u, v])
            if max(line.distance(Point(a)), line.distance(Point(b))) > 2:
                continue
            if line.project(Point(b)) < line.project(Point(a)):
                if one:
                    continue
                u, v = v, u
            for prev, path in (matches.items() if i else [(None, [])]):
                if prev is None or prev == (u, v) or (prev[1] == u and math.dist(a, u) <= 2):
                    options[u, v] = path + ([way] if not path or path[-1] != way else [])
        if not options:
            raise ValueError(f'{name}: no continuous directed match at leg {i}: {a} -> {b}')
        matches = options
    path = next(iter(matches.values()))
    if required_turn and required_turn not in zip(path, path[1:]):
        raise ValueError(f'{name}: expected bus turn {required_turn}, got {path}')
    print(name, round(route.length / 10, 1), 'm', path,
          'nearest gate / footprint (m)', *(round(route.distance(g) / 10, 2) for g in (gates, buildings)))
    return path, next(iter(matches))


def shortest(graph, start, goal):
    best, queue = {start: 0}, [(0, start)]
    while queue:
        cost, node = heapq.heappop(queue)
        if node == goal:
            return cost
        if cost <= best[node]:
            for nxt in graph[node]:
                step = cost + math.dist(node, nxt)
                if step < best.get(nxt, math.inf):
                    best[nxt] = step
                    heapq.heappush(queue, (step, nxt))
    return None


def full_journey(data, html, start):
    # Jagdish Market lies outside Ward 80, so use every extract record with all gates cut.
    gates = {tuple(g) for g in data['gates']}
    segments, graph = [], defaultdict(set)
    for way, points, _, _, one, _, restricted, *rest in data['roads']:
        if restricted:
            continue
        for a, b in zip(points, points[1:]):
            if a == b or a in gates or b in gates:
                continue
            segments.append((way, a, b, one))
            graph[a].add(b)
            if not one:
                graph[b].add(a)
    route = ride(html, 'stationMarket', data)
    footprints = [(r[0], Polygon(r[1]).buffer(0)) for r in data['buildings']]
    near = [footprints[j] for j in STRtree([f for _, f in footprints]).query(route, 'dwithin', 20)]
    path, (_, end) = check_route('stationMarket full', route, segments, union_all([Point(g) for g in gates]),
                                 union_all([f for _, f in near]))
    rows = {r[0]: r for r in data['roads']}
    lines = [(w, LineString(rows[w][1])) for w in dict.fromkeys(path)]
    for building, shape in sorted(near, key=lambda b: route.distance(b[1])):
        gap = route.distance(shape) / 10
        if gap >= 2:
            break
        way = min(lines, key=lambda line: line[1].distance(shape))[0]
        half = rows[way][3] / 2
        print(f'  footprint {building} {gap:.2f} m from centreline on {way} (half width {half:.2f} m)'
              f' at {route.project(shape.centroid) / 10:.0f} m')
    print('  one-way', sum(rows[w][4] for w in path), 'of', len(path), 'ways; unnamed',
          [w for w in path if not rows[w][2]])
    print('  named', list(dict.fromkeys(rows[w][2] for w in path if rows[w][2])))
    reverse = LineString(route.coords[::-1])
    try:
        check_route('stationMarket reversed', reverse, segments, Point(start), Point(start))
        print('  the saved line is legal in reverse')
    except ValueError as error:
        print('  same line in reverse:', str(error).split(': ', 1)[1])
    back = shortest(graph, end, start)
    if back is None:
        raise ValueError('stationMarket: no directed return from Jagdish Market to the station anchor')
    print('  shortest directed return', round(back / 10, 1), 'm')


def render(ward, roads, segments, out, back, gates, routes):
    from PIL import Image, ImageDraw, ImageFont
    image = Image.new('RGB', (1460, 1000), '#102332')
    draw = ImageDraw.Draw(image)

    def text(x, y, msg, size=24):
        draw.text((x, y), msg, font=ImageFont.truetype('Arial.ttf', size), fill='white')

    def panel(x, y, scale, left, top):
        return lambda p: (x + (p[0] - left) * scale, y + (p[1] - top) * scale)

    wide = panel(38, 100, .039, ward.bounds[0], ward.bounds[1])
    zoom = panel(755, 164, .36, 29400, -11700)
    draw.line(list(map(wide, ward.exterior.coords)), '#afbbce', 2)
    for way in roads:
        draw.line(list(map(wide, way[1])), '#846877' if way[6] else '#ffa45c', 2)
    for _, a, b, _ in segments:
        if a in out and b in back:
            draw.line([wide(a), wide(b)], '#58d2bf', 3)
    for gate in gates:
        x, y = wide(gate)
        draw.ellipse((x-3, y-3, x+3, y+3), 'white')
    draw.rectangle((700, 0, 1460, 1000), '#102332')
    box = Polygon([(29400,-11700),(31200,-11700),(31200,-10000),(29400,-10000)])
    for way in roads:
        part = LineString(way[1]).intersection(box)
        for line in getattr(part, 'geoms', [part]):
            if not line.is_empty and line.geom_type == 'LineString':
                draw.line(list(map(zoom, line.coords)), '#846877' if way[6] else '#62889e', 6)
    for route, colour in zip(routes, ['#ffdc58', '#fc80bf']):
        draw.line(list(map(wide, route.coords)), colour, 5)
        draw.line(list(map(zoom, route.intersection(box).coords)), colour, 9)
    for node in [(30573,-10883),(30540,-10935)]:
        x, y = zoom(node)
        draw.ellipse((x-7,y-7,x+7,y+7), 'white')
    text(38, 26, 'Ward records only  /  round trips', 36)
    text(740, 26, 'Bus stand  /  directed route matches', 36)
    text(750, 91, 'Pink: clinic exit    ·    Yellow: station first 500 m')
    text(1140, 215, 'Inner road', 22)
    text(755, 810, 'White junctions: inner road meets the bus approach.')
    text(755, 854, 'Left: orange includes cuts at the ward network edge.')
    text(38, 912, 'Teal: both ways via network    ·    Orange: other / gate cut    ·    Mauve: restricted    ·    White dots on left: gates', 22)
    text(38, 955, '© OpenStreetMap contributors · ODbL 1.0    |    Packed centre lines, north up    |    No field verification', 21)
    image.save(ROOT / 'docs/review/ward-network/audit.jpg', quality=94)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--image', action='store_true')
    args = parser.parse_args()
    data = json.loads((ROOT / 'public/kachiguda.json').read_text())
    html = (ROOT / 'public/index.html').read_text()
    ward = union_all([Polygon(rings[0], rings[1:]) for rings in data['ward']['polygons']])
    roads, lines = [], []
    for row in data['roads']:
        row[1] = list(map(tuple, row[1]))
        line = LineString(row[1])
        if ward.intersects(line):
            roads.append(row)
            lines.append(line)
    gates = {tuple(g) for g in data['gates'] if ward.covers(Point(g))}
    print(data['timestamp'], len(roads), 'records;', sum(r[6] for r in roads), 'restricted;',
          sum(r[4] for r in roads), 'one-way;', Counter(r[8] for r in roads))
    print(len(gates), 'gates;', len(gates.intersection(p for r in roads if not r[6] for p in r[1])), 'on unrestricted records')
    print('interior gates on unrestricted ways:', [r[0] for r in roads if not r[6] and gates.intersection(r[1][1:-1])])
    print('reversed ways:', [r[0] for r in roads if r[-1].get('oneway') == '-1'])
    for row in roads:
        attrs = row[-1]
        if attrs.get('access') in ('private', 'no') and not row[6]:
            raise ValueError(f'Missing restricted flag on {row[0]}')
        if attrs.get('oneway') in ('yes', '1', '-1') and not row[4]:
            raise ValueError(f'Missing one-way flag on {row[0]}')
        if row[0] in (355702790, 160458041, 421213772, 1374007374):
            print('bus approach', row[0], row[1][0], '->' if row[4] else '<->', row[1][-1],
                  'restricted', row[6], 'access', attrs.get('access', 'unknown'))
    inspect_crossings(roads, lines, ward)
    station = substring(ride(html, 'stationMarket', data), 0, 5000)
    origin = station.coords[0]
    start = min((p for r in roads for p in r[1]), key=lambda p: math.dist(p, origin))
    if station.length < 4999.99 or math.dist(start, origin) > 10:
        raise ValueError('Expected 500 m from a station vertex within 1 m')
    print('station anchor', start, 'snap metres', round(math.dist(start, station.coords[0])/10, 2))
    print('Ignoring gates:')
    network(roads, set(), start)
    print('Removing segments incident to gates:')
    segments, out, back = network(roads, gates, start)
    print('Same Ward segments with external connections:')
    network(data['roads'], set(map(tuple, data['gates'])), start, segments)
    footprints = [(r[0], Polygon(r[1]).buffer(0)) for r in data['buildings'] if ward.intersects(Polygon(r[1]))]
    tree = STRtree([shape for _, shape in footprints])
    for road, line in zip(roads, lines):
        if road[6]:
            continue
        for j in tree.query(line, predicate='intersects'):
            building, shape = footprints[j]
            overlap = line.intersection(shape).length / 10
            if overlap > 1:
                print('footprint overlap >1 m:', road[0], road[-1], building, round(overlap, 1), 'm')
    buildings = union_all([shape for _, shape in footprints])
    gate_points = union_all([Point(g) for g in gates])
    inbound = ride(html, 'return', data)
    routes = {'stationMarket': station, 'clinic': substring(ride(html, 'clinic', data), 0, 1000),
              'return': substring(inbound, -1000, inbound.length), 'college': ride(html, 'college', data),
              'bus': ride(html, 'bus', data)}
    turns = {'clinic': (355702790, 160458041), 'return': (160458041, 355702790)}
    for name, route in routes.items():
        check_route(name, route, segments, gate_points, buildings, turns.get(name))
    full_journey(data, html, start)
    if args.image:
        render(ward, roads, segments, out, back, gates, [station, routes['clinic']])


if __name__ == '__main__':
    main()
