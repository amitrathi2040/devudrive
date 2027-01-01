"""Route the school preset over public, drivable roads in the bundled extract (#130, #138).

python3 tools/school-route.py [lon,lat]  ->  prints the preset tuple to paste into public/index.html.

Uses only ways the game treats as drivable: not restricted (no access=private etc.),
one-ways in their mapped direction, and no segment within 2 m of a mapped gate.
Pass another start as lon,lat to compare alternatives.
"""
import heapq, json, math, sys

# Old start 78.500572,17.396721 (beside Mini Supermarket) is reachable only through the private
# Fever Hospital campus road, so the default is the nearest public point on Street Number 21.
START = tuple(map(float, sys.argv[1].split(','))) if len(sys.argv) > 1 else (78.499832, 17.397016)
END = (78.502546, 17.397896)     # Arya Bhatta Primary School, Street no 14

data = json.load(open('public/kachiguda.json'))
o, E = data['origin'], data['east']
def ll(x, z): return (round(o[0] + x / E, 6), round(o[1] - z / 111195, 6))
def xy(lon, lat): return ((lon - o[0]) * E, (o[1] - lat) * 111195)
gates = [(x / 10, z / 10) for x, z in data['gates']]

def seg_dist(p, a, b):
    dx, dz = b[0] - a[0], b[1] - a[1]; L = dx * dx + dz * dz or 1
    t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L))
    return math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz)

graph, info, pos = {}, {}, {}
for way, line, name, w, oneway, kind, restricted, *_ in data['roads']:
    if restricted: continue
    pts = [(x / 10, z / 10) for x, z in line]
    for a, b in zip(pts, pts[1:]):
        if any(seg_dist(g, a, b) < 2 for g in gates): continue
        ka, kb = ll(*a), ll(*b); pos[ka], pos[kb] = a, b
        d = math.dist(a, b)
        graph.setdefault(ka, []).append((kb, d, way)); info[(ka, kb)] = (way, name)
        if not oneway:
            graph.setdefault(kb, []).append((ka, d, way)); info[(kb, ka)] = (way, name)

def snap(lonlat):
    p = xy(*lonlat)
    return min(graph, key=lambda k: math.dist(pos[k], p))

s, t = snap(START), snap(END)
best, prev, queue = {s: 0}, {}, [(0, s)]
while queue:
    d, k = heapq.heappop(queue)
    if k == t: break
    if d > best[k]: continue
    for n, w, _ in graph[k]:
        if d + w < best.get(n, 1e18): best[n] = d + w; prev[n] = k; heapq.heappush(queue, (d + w, n))
if t not in prev: sys.exit('no public route')
path = [t]
while path[-1] != s: path.append(prev[path[-1]])
path.reverse()

def bearing(a, b):
    ax, az = pos[a]; bx, bz = pos[b]
    return math.degrees(math.atan2(bx - ax, -(bz - az)))  # 0 = north, clockwise
steps = []
for i in range(1, len(path) - 1):
    a, b, c = path[i - 1], path[i], path[i + 1]
    w1, w2 = info[(a, b)][0], info[(b, c)][0]
    turn = (bearing(b, c) - bearing(a, b) + 540) % 360 - 180
    branches = len({n for n, *_ in graph.get(b, [])} | {k for k, nb in graph.items() if any(n == b for n, *_ in nb)}) > 2
    if abs(turn) < 25 or not branches and w1 == w2: continue
    if w1 == w2 and abs(turn) < 45: continue
    side = 'right' if turn > 0 else 'left'
    action = ('slight ' if abs(turn) < 50 else 'sharp ' if abs(turn) > 130 else '') + side
    name = info[(b, c)][1]
    steps.append([b[0], b[1], action] + ([name] if name else []))

def encode(points):
    out, plat, plon = [], 0, 0
    for lon, lat in points:
        for v, p in ((round(lat * 1e6), plat), (round(lon * 1e6), plon)):
            d = v - p; d = ~(d << 1) if d < 0 else d << 1
            while d >= 32: out.append(chr((32 | d & 31) + 63)); d >>= 5
            out.append(chr(d + 63))
        plat, plon = round(lat * 1e6), round(lon * 1e6)
    return ''.join(out)

length = sum(math.dist(pos[a], pos[b]) for a, b in zip(path, path[1:]))
ways = []
for a, b in zip(path, path[1:]):
    if not ways or ways[-1] != info[(a, b)][0]: ways.append(info[(a, b)][0])
print(json.dumps({'length': round(length), 'points': len(path), 'ways': ways, 'steps': steps,
                  'start_snap_m': round(math.dist(pos[s], xy(*START)), 1), 'end_snap_m': round(math.dist(pos[t], xy(*END)), 1)}))
print("['school','Street No 21, near Mini Supermarket','Arya Bhatta Primary School','%s',%s]," % (encode(path).replace('\\', '\\\\'), json.dumps(steps, separators=(',', ':')).replace('"', "'")))
