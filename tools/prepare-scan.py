"""Level and crop a licensed photogrammetry vehicle scan for Devu Drive (#275).

python3 tools/prepare-scan.py source.glb output.glb --length 1.834 --radii .233,.217 \
    --mask x0,x1,y0,y1,z0,z1[,r,g,b] [--mask ...]

The source is a Sketchfab export whose primitives share one material. The script bakes its node
transform, fits and removes the scanned ground patch, keeps the vehicle's connected
surface, turns the long axis to -z (front) and scales it to the published overall
length. Texture, UVs and the original author/licence/source metadata are kept; the
changes are recorded in asset.extras.modifications. Wheels are split into their own
nodes about each axle so the game can roll them, and each --mask box (output metres)
is painted over in the texture, e.g. to remove a real registration plate.
"""
import argparse, json, struct
import numpy as np

p = argparse.ArgumentParser()
p.add_argument('source'); p.add_argument('output')
p.add_argument('--length', type=float, required=True, help='published overall length in metres')
p.add_argument('--ground', type=float, default=.35, help='ground band height in source units')
p.add_argument('--radii', default='.23,.23', help='front,rear tyre radius in metres for the wheel split')
p.add_argument('--mask', action='append', default=[], help='x0,x1,y0,y1,z0,z1[,r,g,b] box whose texture is painted over (default plate white)')
p.add_argument('--wheel-width', type=float, default=.11, help='tyre width in metres for the wheel split')
p.add_argument('--track', type=float, default=0, help='car track in metres: split four wheels at +/- track/2')
p.add_argument('--no-ground', action='store_true', help='source has no scanned ground patch to remove')
p.add_argument('--reverse', action='store_true', help='turn the result end for end (cars whose taller end is the rear)')
a = p.parse_args()

raw = open(a.source, 'rb').read()
n = struct.unpack('<I', raw[12:16])[0]
gl = json.loads(raw[20:20 + n]); binary = raw[28 + n:]
prims = [(mi, pr) for mi, m in enumerate(gl['meshes']) for pr in m['primitives']]
assert len({pr['material'] for _, pr in prims}) == 1, 'expected one shared material'
prim = prims[0][1]

def accessor(i):
    acc = gl['accessors'][i]; view = gl['bufferViews'][acc['bufferView']]
    offset = view.get('byteOffset', 0) + acc.get('byteOffset', 0)
    dtype = {5126: np.float32, 5125: np.uint32, 5123: np.uint16}[acc['componentType']]
    k = {'VEC3': 3, 'VEC2': 2, 'SCALAR': 1}[acc['type']]
    out = np.frombuffer(binary, dtype, acc['count'] * k, offset).astype(np.float64 if dtype == np.float32 else np.int64)
    return out.reshape(-1, k) if k > 1 else out

# Bake each mesh node's matrix chain and merge the primitives.
def chain(index, mesh, acc=np.eye(4)):
    node = gl['nodes'][index]
    m = np.array(node['matrix']).reshape(4, 4).T if 'matrix' in node else np.eye(4)
    acc = acc @ m
    if node.get('mesh') == mesh: return acc
    for c in node.get('children', []):
        r = chain(c, mesh, acc)
        if r is not None: return r
Ws, Ns, UVs, Is, base = [], [], [], [], 0
for mi, pr in prims:
    M = chain(gl['scenes'][gl.get('scene', 0)]['nodes'][0], mi)
    P = accessor(pr['attributes']['POSITION']); N = accessor(pr['attributes']['NORMAL'])
    Ws.append((np.c_[P, np.ones(len(P))] @ M.T)[:, :3]); n_ = N @ np.linalg.inv(M[:3, :3]); Ns.append(n_)
    UVs.append(accessor(pr['attributes']['TEXCOORD_0']))
    Is.append((accessor(pr['indices']).reshape(-1, 3) if 'indices' in pr else np.arange(len(P)).reshape(-1, 3)) + base); base += len(P)
W, NW, UV, I = np.vstack(Ws), np.vstack(Ns), np.vstack(UVs), np.vstack(Is)
NW /= np.linalg.norm(NW, axis=1, keepdims=True) + 1e-12
# Index identical vertices (unindexed exports repeat every corner).
key = np.round(np.c_[W * 1e4, NW * 1e3, UV * 1e5]).astype(np.int64)
_, first, remap = np.unique(key, axis=0, return_index=True, return_inverse=True)
W, NW, UV, I = W[first], NW[first], UV[first], remap.ravel()[I]

# Ground plane from the lowest band of points; level it to y = 0.
floor = np.percentile(W[:, 1], 1)
low = W[W[:, 1] < floor + a.ground * 2]
centre = low.mean(0); _, _, vt = np.linalg.svd(low - centre, full_matrices=False); up = vt[2]
if a.no_ground: centre, up = np.array([0, W[:, 1].min(), 0]), np.array([0., 1, 0])
if up[1] < 0: up = -up
axis = np.cross(up, [0, 1, 0]); s = np.linalg.norm(axis); c = up[1]
K = np.array([[0, -axis[2], axis[1]], [axis[2], 0, -axis[0]], [-axis[1], axis[0], 0]])
R = np.eye(3) + K + K @ K * ((1 - c) / (s * s)) if s > 1e-9 else np.eye(3)
W = (W - centre) @ R.T; NW = NW @ R.T

# Drop the ground band, then keep the connected vehicle surface.
above = (W[I][:, :, 1] > (-1 if a.no_ground else a.ground)).any(1)
T = I[above]
# Exports split vertices along UV seams, so connect surfaces by welded position.
_, weld = np.unique(np.round(W / (a.ground * .15)).astype(np.int64), axis=0, return_inverse=True)
weld = weld.ravel(); T = T.copy(); Tw = weld[T]
parent = np.arange(weld.max() + 1)
def find(x):
    while parent[x] != x: parent[x] = parent[parent[x]]; x = parent[x]
    return x
for t in Tw:
    r0 = find(t[0])
    for v in t[1:]:
        r = find(v)
        if r != r0: parent[r] = r0
roots = np.array([find(t[0]) for t in Tw])
ids, counts = np.unique(roots, return_counts=True)
main = ids[counts.argmax()]
box_lo, box_hi = W[T[roots == main].ravel()].min(0), W[T[roots == main].ravel()].max(0)
pad = (box_hi - box_lo) * .04
keep = list(ids) if a.no_ground else []
for rid, cnt in ([] if a.no_ground else zip(ids, counts)):
    v = W[T[roots == rid].ravel()]
    if rid == main or (cnt > 30 and (v.min(0) > box_lo - pad).all() and (v.max(0) < box_hi + pad).all()): keep.append(rid)
T = T[np.isin(roots, keep)]

# Long horizontal axis to z; the taller end (handlebar, mirrors) faces -z.
used = np.unique(T.ravel()); V = W[used]
xz = V[:, [0, 2]] - V[:, [0, 2]].mean(0)
_, _, vt = np.linalg.svd(xz, full_matrices=False); ang = np.arctan2(vt[0][0], vt[0][1])
Ry = np.array([[np.cos(ang), 0, -np.sin(ang)], [0, 1, 0], [np.sin(ang), 0, np.cos(ang)]])
W = W @ Ry.T; NW = NW @ Ry.T; V = W[used]
mid = (V[:, 2].min() + V[:, 2].max()) / 2
if (V[V[:, 2] > mid, 1].max() > V[V[:, 2] < mid, 1].max()) != a.reverse:
    W[:, [0, 2]] *= -1; NW[:, [0, 2]] *= -1; V = W[used]
lo, hi = V.min(0), V.max(0)
W = (W - [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]) * (a.length / (hi[2] - lo[2]))
V = W[used]; size = V.max(0) - V.min(0)

# Wheels: tyre-contact clusters at each end; split triangles inside each wheel disc.
radii = [float(v) for v in a.radii.split(',')]; half = a.wheel_width / 2
sides = [-a.track / 2, a.track / 2] if a.track else [0]
ends, names, pivots = [], ['body'], [np.zeros(3)]
for sign, r, label in zip((-1, 1), radii, ('front', 'rear')):
    for x in sides:
        # Tyre contact patches sit near the ends; a side stand touches down near the middle.
        band = V[(V[:, 1] < .03) & (V[:, 2] * sign > a.length * .18) & (np.abs(V[:, 0] - x) < half * 1.5)]
        axle = np.array([x, r, np.median(band[:, 2]) if len(band) else sign * a.length * .35])
        ends.append((axle, r)); pivots.append(axle)
        names.append(label + '_wheel' + ('' if not a.track else '_left' if x < 0 else '_right'))
groups = [[] for _ in names]
for t in T:
    cen = W[t].mean(0); placed = False
    for k, (axle, r) in enumerate(ends):
        d = cen - axle
        if abs(d[0]) < half and np.hypot(d[1], d[2]) < r * .98:
            groups[k + 1].append(t); placed = True; break
    if not placed: groups[0].append(t)

# Write one node per group with its own compact vertex set; wheels pivot at their axle.
buf = bytearray(); views = []; accs = []; meshes = []; nodes = []
def push(array, target=None):
    while len(buf) % 4: buf.append(0)
    views.append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': array.nbytes, **({'target': target} if target else {})})
    buf.extend(array.tobytes()); return len(views) - 1
def add(arr, kind, comp, minmax=False):
    v = push(arr, 34963 if kind == 'SCALAR' else 34962)
    acc = {'bufferView': v, 'componentType': comp, 'count': len(arr), 'type': kind}
    if minmax: acc['min'] = arr.min(0).tolist(); acc['max'] = arr.max(0).tolist()
    accs.append(acc); return len(accs) - 1
for name, tris, pivot in zip(names, groups, pivots):
    if not tris: continue
    tris = np.array(tris); verts, inv = np.unique(tris.ravel(), return_inverse=True)
    pos = (W[verts] - pivot).astype(np.float32); nor = NW[verts].astype(np.float32); uv = UV[verts].astype(np.float32)
    attrs = {'POSITION': add(pos, 'VEC3', 5126, True), 'NORMAL': add(nor, 'VEC3', 5126), 'TEXCOORD_0': add(uv, 'VEC2', 5126)}
    idx = add(inv.astype(np.uint32), 'SCALAR', 5125)
    meshes.append({'name': name, 'primitives': [{'attributes': attrs, 'indices': idx, 'material': prim['material'], 'mode': 4}]})
    nodes.append({'name': name, 'mesh': len(meshes) - 1, **({'translation': pivot.tolist()} if name != 'body' else {})})
# Images and their views.
images = []
specs = [[float(v) for v in m.split(',')] for m in a.mask]
boxes = [(np.array(v[:6]).reshape(3, 2), tuple(int(c) for c in v[6:9]) if len(v) >= 9 else (232, 232, 226)) for v in specs]
painted = [(t, colour) for t in T for b, colour in boxes if ((W[t].mean(0) > b[:, 0]) & (W[t].mean(0) < b[:, 1])).all()]
masked = [t for t, _ in painted]
colour_images = {gl['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']]['source']
                 for m in gl['materials'] if 'baseColorTexture' in m.get('pbrMetallicRoughness', {})}
for k, img in enumerate(gl.get('images', [])):
    view = gl['bufferViews'][img['bufferView']]; data = binary[view.get('byteOffset', 0):view.get('byteOffset', 0) + view['byteLength']]
    if masked and k in colour_images:
        import io
        from PIL import Image, ImageDraw, ImageFilter
        tex = Image.open(io.BytesIO(data)).convert('RGB'); w, h = tex.size
        for colour in {c for _, c in painted}:
            layer = Image.new('L', (w, h), 0); pen = ImageDraw.Draw(layer)
            for t, c in painted:
                if c == colour: pen.polygon([(u * w, v * h) for u, v in UV[t]], fill=255)
            tex.paste(colour, mask=layer.filter(ImageFilter.MaxFilter(5)))
        out = io.BytesIO(); tex.save(out, 'JPEG', quality=90); data = out.getvalue()
        img = {**img, 'mimeType': 'image/jpeg'}
    images.append({**img, 'bufferView': push(np.frombuffer(data, np.uint8))})
while len(buf) % 4: buf.append(0)
extras = dict(gl['asset'].get('extras', {}))
extras['modifications'] = ('Devu Drive tools/prepare-scan.py: baked node transform, removed the scanned ground patch and '
    'detached fragments, levelled and aligned the vehicle (front to -z), uniformly scaled to the published overall length '
    f'{a.length} m, and split the wheels into separate nodes. Original UVs retained; '
    + (f'{len(masked)} texture triangles painted over to remove a real registration plate.' if masked else 'texture unchanged.'))
out = {'asset': {'version': '2.0', 'generator': 'Devu Drive prepare-scan', 'extras': extras},
       'scene': 0, 'scenes': [{'nodes': [len(nodes)]}],
       'nodes': nodes + [{'name': 'vehicle', 'children': list(range(len(nodes)))}],
       'meshes': meshes, 'materials': gl['materials'], 'textures': gl.get('textures', []), 'samplers': gl.get('samplers', []),
       'images': images, 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(buf)}]}
text = json.dumps(out, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4)
total = 28 + len(text) + len(buf)
with open(a.output, 'wb') as f:
    f.write(struct.pack('<5I', 0x46546C67, 2, total, len(text), 0x4E4F534A)); f.write(text)
    f.write(struct.pack('<2I', len(buf), 0x004E4942)); f.write(bytes(buf))
print(json.dumps({'triangles': {k: len(g) for k, g in zip(names, groups)}, 'size_m': np.round(size, 3).tolist(),
                  'wheelbase_m': round(float(ends[-1][0][2] - ends[0][0][2]), 3), 'masked': len(masked), 'bytes': total}))
