"""Report #41 name candidates in the baked map, without network access."""
import json
import re
from math import hypot
from pathlib import Path

data = json.loads((Path(__file__).resolve().parents[1] / 'public/kachiguda.json').read_text())
places = data['places']
targets = re.compile(r'master\W*bak|ra\W*t?\W*na\W*deep', re.I)


def node(osm_id):
    return next(p for p in places if p[5]['id'] == osm_id)


def distance(a, b):
    # Local coordinates are packed in decimetres (tools/kachiguda.py).
    return hypot(a[0] - b[0], a[1] - b[1]) / 10


def report(label, rows):
    hits = [p for p in rows if targets.search(p[2])]
    named = sum(bool(p[2] and p[5]['business']) for p in rows)
    print(f'{label:20} {len(rows):6} {named:8} {len(hits):7}')
    return hits


print('Area                 Places   Flagged    Hits')
matches = report('Full extract', places)
for anchor in (2460493707, 2261561636):
    center = node(anchor)
    report(center[2] + ' / 500 m', [p for p in places if distance(p, center) <= 500])
print(f"Building names: {sum(bool(targets.search(b[3])) for b in data['buildings'])} hits / {len(data['buildings'])} records")
for match in matches:
    print(f"{match[2]} / node {match[5]['id']}")
    for anchor in (2460493707, 2261561636, 2935028753):
        center = node(anchor)
        print(f'  {distance(match, center):.0f} m from {center[2]} suburb node')
