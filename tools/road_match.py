"""Rank incoming WGS84 lines against the packed road map for human review."""
import argparse
from collections import Counter
from datetime import datetime
import hashlib
import json
import math
from pathlib import Path
import re
import unicodedata
from urllib.parse import urlsplit

from shapely import LineString, STRtree


NORTH = 111195
RADIUS = 8
FIELDS = 'id name source license observed_at road_class layer source_url'.split()


def text(value):
    return isinstance(value, str) and bool(value.strip())


def layer(value):
    if re.fullmatch(r'[+-]?\d{1,3}', str(value)):
        return int(value)


def issues(p):
    bad = {k for k in FIELDS if not text(p.get(k))}
    if type(p.get('id')) is int:
        bad.discard('id')
    if layer(p.get('layer')) is None:
        bad.add('layer')
    else:
        bad.discard('layer')
    try:
        datetime.fromisoformat(str(p.get('observed_at')).replace('Z', '+00:00'))
    except ValueError:
        bad.add('observed_at')
    try:
        url = urlsplit(str(p.get('source_url')))
        if url.scheme not in ('http', 'https') or not url.hostname:
            bad.add('source_url')
    except ValueError:
        bad.add('source_url')
    return sorted(bad)


def normalize(name):
    words = unicodedata.normalize('NFKC', name).casefold().replace('.', '').split()
    return ' '.join({'rd': 'road', 'st': 'street'}.get(w, w) for w in words)


def name_relation(row, p):
    if not text(p.get('name')):
        return 'missing'
    if not row[2]:
        return 'unnamed_target'
    if p['name'] == row[2]:
        return 'same'
    aliases = [row[2], row[9].get('name:te', '')]
    return 'possible_alias' if normalize(p['name']) in map(normalize, aliases) else 'conflict'


def tangent(line, d):
    a = line.interpolate(max(0, d - 3))
    b = line.interpolate(min(line.length, d + 3))
    length = a.distance(b) or 1
    return (b.x - a.x) / length, (b.y - a.y) / length


def samples(line):
    n = min(512, max(5, math.ceil(line.length / 4)))
    for i in range(n):
        d = (i + .5) * line.length / n
        yield line.interpolate(d), tangent(line, d)


def score(points, target):
    support = quality = 0
    for point, (x, y) in points:
        distance = point.distance(target)
        if distance > RADIUS:
            continue
        u, v = tangent(target, target.project(point))
        alignment = min(1, abs(x * u + y * v))
        if alignment >= math.cos(math.radians(25)):
            support += 1
            quality += alignment * (1 - distance / 12)
    return round(quality / len(points), 4), round(support / len(points), 4)


class Matcher:
    def __init__(self, data):
        self.data = data
        self.lines = [LineString([(x / 10, y / 10) for x, y in r[1]]) for r in data['roads']]
        self.index = STRtree(self.lines)

    def project(self, geometry):
        if not isinstance(geometry, dict) or geometry.get('type') != 'LineString':
            raise ValueError('expected LineString')
        lon, lat = self.data['origin']
        points = []
        for x, y in geometry['coordinates']:
            if (type(x) not in (int, float) or type(y) not in (int, float)
                    or not (-180 <= x <= 180 and -90 <= y <= 90)):
                raise ValueError('invalid position')
            points.append(((x - lon) * self.data['east'], (lat - y) * NORTH))
        if len(points) < 2 or not (line := LineString(points)).length:
            raise ValueError('empty line')
        return line

    def rank(self, line, p, exclude_way=None):
        points = list(samples(line))
        ranked = []
        rejected = Counter()
        for idx in self.index.query(line, predicate='dwithin', distance=RADIUS):
            row = self.data['roads'][idx]
            if row[0] == exclude_way:
                continue
            attrs = row[9]
            elevated = any(attrs.get(k, 'no') != 'no' for k in ('bridge', 'tunnel'))
            level = layer(attrs.get('layer', None if elevated else 0))
            incoming = layer(p.get('layer'))
            if level is not None and incoming is not None and level != incoming:
                rejected['layer_mismatch'] += 1
                continue
            quality, support = score(points, self.lines[idx])
            if support < .75 or quality < .55 or support * line.length < 12:
                rejected['insufficient_aligned_overlap'] += 1
                continue
            flags = []
            if level is None or incoming is None:
                flags.append('unknown_layer')
            if row[5] != p.get('road_class'):
                flags.append('class_differs')
            ranked.append(dict(row=int(idx), way=row[0], current_name=row[2], layer=level,
                               road_class=row[5], name_relation=name_relation(row, p),
                               score=quality, support=support, flags=flags))
        ranked.sort(key=lambda r: (-r['score'], r['row']))
        return ranked, dict(rejected)

    def review(self, collection, exclude_way=None):
        if (collection.get('type') != 'FeatureCollection' or 'crs' in collection
                or not isinstance(collection.get('features'), list)):
            raise ValueError('expected RFC 7946 FeatureCollection without crs')
        records = []
        ids = Counter()
        for i, feature in enumerate(collection['features']):
            f = feature if isinstance(feature, dict) else {}
            p = f.get('properties') if isinstance(f.get('properties'), dict) else {}
            provenance = {k: p[k] for k in FIELDS + ['lineage'] if k in p}
            record = dict(feature=i, provenance=provenance, invalid_fields=issues(p),
                          candidates=[], rejected={}, status='invalid_geometry')
            records.append(record)
            ids[str(p.get('source')), str(p.get('id'))] += 1
            if f.get('type') != 'Feature':
                continue
            try:
                line = self.project(f.get('geometry'))
            except (KeyError, TypeError, ValueError):
                continue
            ranked, rejected = self.rank(line, p, exclude_way)
            record.update(candidates=ranked, rejected=rejected, length_m=round(line.length, 2))
            if not ranked:
                record['status'] = 'unmatched'
            elif len(ranked) > 1 and round(ranked[0]['score'] - ranked[1]['score'], 4) <= .12:
                record['status'] = 'ambiguous'
            elif (ranked[0]['flags'] or record['invalid_fields']
                  or ranked[0]['name_relation'] == 'conflict'):
                record['status'] = 'hold'
            else:
                record['status'] = 'review'
        for record in records:
            p = record['provenance']
            if ids[str(p.get('source')), str(p.get('id'))] > 1:
                record['invalid_fields'].append('duplicate_source_id')
                if record['status'] == 'review':
                    record['status'] = 'hold'
        return dict(counts=dict(Counter(r['status'] for r in records)), records=records)


def load(path):
    raw = path.read_bytes()
    return json.loads(raw), hashlib.sha256(raw).hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('incoming', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('--map', type=Path, default=Path('public/kachiguda.json'))
    args = parser.parse_args()
    data, map_hash = load(args.map)
    incoming, input_hash = load(args.incoming)
    result = Matcher(data).review(incoming)
    result.update(map_sha256=map_hash, incoming_sha256=input_hash, map_source=data['source'],
                  map_timestamp=data['timestamp'], review_only=True)
    payload = json.dumps(result, ensure_ascii=False, sort_keys=True, indent=2, allow_nan=False)
    with args.output.open('x', encoding='utf-8') as out:
        out.write(payload + '\n')
    print(result['counts'])


if __name__ == '__main__':
    main()
