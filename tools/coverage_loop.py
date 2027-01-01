"""Rank missing public names and missing street evidence independently. Never publish raw listings."""
import datetime as dt
import json
import math
import re
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from urllib.request import urlopen
from xml.etree import ElementTree

import commons
import overture_places as op


def newest_release():
    with urlopen(op.BUCKET + '?list-type=2&prefix=release%2F&delimiter=%2F', timeout=30) as res:
        listing = ElementTree.fromstring(res.read())
    if listing.findtext('{*}IsTruncated') != 'false':
        raise ValueError('Incomplete Overture release listing')
    versions = [e.text.split('/')[1] for e in listing.findall('{*}CommonPrefixes/{*}Prefix')
                if re.fullmatch(r'release/\d{4}-\d\d-\d\d\.\d+/', e.text)]
    return max(versions, key=lambda v: (v[:10], int(v[11:])))


def report(pack, entries, cells, photos):
    targets = commons.landmarks(pack, expand=True)
    previews = {c['osm'] for c in photos['candidates'] if c['view'] == 'exterior-preview'}
    gaps = Counter()
    for key, (_, x, z) in targets.items():
        cell = math.floor(x / 2000), math.floor(z / 2000)
        if key not in previews and cell in cells:
            gaps[cell] += 1
    empty = [k for k, v in cells.items() if not v['directory']]
    print(f'Planner: {len(entries)} entries; {len(empty)}/{len(cells)} cells without an entry.')
    print(f'Overture: {sum(c["scanned"] for c in cells.values())} records; '
          f'{sum(c["added"] for c in cells.values())} potential additions after screening.')
    print(f'Commons: {photos["files"]} files; {photos["eligible"]} eligible; '
          f'{photos["matched"]}/{len(targets)} targets with leads; {len(previews)} with reviewed exterior previews.')
    print('Public landmark records without reviewed exterior previews:', len(targets) - len(previews))
    print('Missing preview counts by cell (east, south in 200 m units):', gaps.most_common(10))
    print('Empty cells with most source records (not verified omissions):',
          sorted(((k, cells[k]['scanned']) for k in empty), key=lambda item: -item[1])[:10])
    print('Public photo leads needing review (map ID, Commons ID, date):')
    for c in photos['candidates']:
        if c['view'] != 'exterior-preview':
            print(c['osm'], c['pageid'], c['date'])


def main():
    pack = json.loads(commons.PACK.read_text())
    entries = op.directory(include_supplement=True)
    release = newest_release()
    print('OSM', pack['timestamp'], 'Overture', release, flush=True)
    files = op.parts(release)
    download = op.Download()
    with ThreadPoolExecutor(6) as pool:
        chunks = pool.map(lambda part: op.scan(op.RemoteFile(download, *part), pack['bounds']), files)
        cells, _ = op.audit((row for chunk in chunks for row in chunk), pack, entries, release)
    photos = commons.audit(pack, dt.date(2015, 1, 1), dt.datetime.now(dt.timezone.utc).date(), expand=True)
    report(pack, entries, cells, photos)
    ids = re.search(r'const reviewedWallIds=(\[.*?\]);', op.HTML.read_text(), re.S)
    print('Registered wall bundles (not a recognition score):', len(json.loads(ids[1])))


if __name__ == '__main__':
    main()
