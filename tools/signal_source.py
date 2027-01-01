"""Compare the dated OSM signal inventory with the local pack (same dependencies as kachiguda.py)."""
import json
import kachiguda as bake

pack = json.loads((bake.ROOT / 'public/kachiguda.json').read_text())
w, s, e, n = pack['bounds']
query = f'''[out:json][date:"{pack['timestamp']}"][timeout:60][bbox:{s},{w},{n},{e}];
(node[highway=traffic_signals];node[crossing=traffic_signals];node["crossing:signals"=yes];node[traffic_signals];);out;'''
nodes = bake.request_osm(query)['elements']
source = {}
for node in nodes:
    tags = node['tags']
    if tags.get('highway') == 'traffic_signals':
        source[node['id']] = bake.pack([bake.xy(node)])[0]
    else:
        print('Review separately:', node['id'], tags)
rows = [p for p in pack['places'] if p[4] == 'traffic_signals']
packed = {p[5]['id']: p[:2] for p in rows}
print(pack['timestamp'], 'OSM:', len(source), 'packed:', len(rows),
      'missing:', sorted(source.keys() - packed.keys()), 'extra:', sorted(packed.keys() - source.keys()),
      'moved:', sorted(k for k in source.keys() & packed.keys() if source[k] != packed[k]))
if source != packed or len(rows) != len(packed):
    raise SystemExit('Signal inventory mismatch')
