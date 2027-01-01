"""Audit public Commons metadata for a reviewed set of Kachiguda landmarks."""
import argparse
import calendar
import datetime as dt
import json
import math
from pathlib import Path
import re
import time
import unicodedata
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen


PACK = Path(__file__).resolve().parents[1] / 'public/kachiguda.json'
LIMIT = 500
RADIUS = 250
K = r'kach[ei]guda'
# Manual thumbnail observations at the docs/commons.md snapshot, never
# inferred from title/distance. Recheck the current revision before use.
EXTERIORS = {
    58098013: '77487c979b2cd79136e010b1c7ac1b4886e2f030',
    70753129: '9689fd0e349d646c0f262642fb0b9a2e9ff962f6',
    72941507: '4395d3b69c64c818bc6c29fee60c0a183280ba90',
    86344724: '038f607a8aab43babef5114e0a0cd39de9b49484',
    86344725: '6219bd09034a0e86a25e9815a9883361d28b0456',
    86344726: '0e9dcb11787ebf46e5774be6c187042f09525a02',
    87412235: 'c75f866baa7f95d5afeac7f136fff47cb86ec6b2',
    90510276: '9dee9d70304b29e31b2e1b128a622d10748d0167',
    98430164: '4d2b7022ab56cf3c73ab8713306dc53e4fbede32',
    124562241: '999513f8200ba25673654359b1198641596dc02d',
    159984487: '04b2512b3f5117e7c1b05dae127a40ae5f84c2f2',
    159984518: '082df3254c0ddc3cbe7e5939b02375dcfc20bd16',
    159984605: 'c16dcbf2f32d7e93ead5f42fd85506b9ab7f694f',
    160347364: '8c87bfc9cba6fc1f9e54516106b2aa2ae01a98af',
}
# Exact public OSM targets and anchored file stems. Keep metro stops distinct
# from similarly named campuses, rail stations and bus terminals.
TARGETS = {
    'node/307023348': rf'{K} (?:railway )?station(?: entrance| facade| front| hyderabad)?',
    'node/2447314493': rf'{K} tg?srtc bus station(?: front)?',
    'node/2447311750': r'(?:shri|shree) shyam baba mandir (?:kachiguda|kacheguda)',
    'way/356516954': r'st george s church(?: 20332056308)?',
    'way/417286609': r'st joseph s cathedral(?: hyderabad)?',
    'way/170860198': r'(?:moazzam jahi|mj) market(?: abids| hyderabad)?',
    'node/8759163871': r'government (?:e n t|ent) hospital(?: koti(?: hyderabad)?)?',
    'way/105728936': r'(?:file )?nizam college(?: hyderabad)?',
    'relation/10429489': r'osmania medical college(?: hyderabad telangana india)?',
    'node/11738179187': r'(?:gates of )?osmania medical college metro station',
    'node/11738179194': r'gandhi bhavan metro station',
    'node/7358663499': r'sultan bazar metro station(?: hyderabad)?',
    'node/11738179188': r'nampally metro station',
    'node/11738179200': r'assembly metro station',
    'node/7358663501': r'narayanaguda metro station',
    'node/7358663502': r'chikkadpally metro station',
    'node/289656763': r'(?:hyderabad deccan|nampally) railway station(?: hyderabad)?',
    'way/318508279': r'(?:lal bahadur shastri|lb) stadium(?: hyderabad)?',
    'way/116944236': r'public gardens(?: hyderabad)?',
    'way/378458224': r'(?:ap|telangana) state archaeology museum(?: hyderabad)?',
}


def api(**params):
    url = 'https://commons.wikimedia.org/w/api.php?' + urlencode(dict(
        action='query', format='json', maxlag=5, **params))
    request = Request(url, headers={'User-Agent': 'DevuDrive/1.0 (https://github.com/amitrathi2040/devudrive/issues/53)'})
    for attempt in range(4):
        time.sleep(0.3)
        try:
            with urlopen(request, timeout=45) as response:
                data = json.load(response)
            if 'warnings' in data:
                raise RuntimeError(data['warnings'])
            if 'error' not in data:
                return data
            if data['error']['code'] != 'maxlag':
                raise RuntimeError(data['error']['code'])
        except HTTPError as error:
            if error.code not in (429, 502, 503, 504):
                raise
        time.sleep(5 * 2**attempt)
    raise RuntimeError('Commons unavailable; coverage incomplete')


def pages(query, **params):
    continuation = {}
    while True:
        data = query(**params, **continuation)
        yield data['query']
        if 'continue' not in data:
            return
        continuation = data['continue']


def scan(bounds, query=api, depth=0):
    west, south, east, north = bounds
    box = f'{north}|{west}|{south}|{east}'
    for page in pages(query, list='geosearch', gsnamespace=6, gsbbox=box, gslimit=LIMIT):
        rows = page['geosearch']
        for row in rows:
            if west <= row['lon'] <= east and south <= row['lat'] <= north:
                yield row
    # GeoData can silently cap the last page, even without a continuation.
    if len(rows) == LIMIT:
        if depth >= 14:
            raise RuntimeError('Saturated tile; coverage incomplete')
        x, y = (west + east) / 2, (south + north) / 2
        for left, right in ((west, x), (x, east)):
            for bottom, top in ((south, y), (y, north)):
                yield from scan((left, bottom, right, top), query, depth + 1)


def metadata(ids, query=api):
    for i in range(0, len(ids), 50):
        for page in pages(query, prop='imageinfo', pageids='|'.join(map(str, ids[i:i+50])),
                          iiprop='mime|sha1|extmetadata', iiextmetadatafilter='DateTimeOriginal|LicenseShortName|LicenseUrl'):
            yield from page['pages'].values()


PUBLIC_KINDS = {'place_of_worship', 'station', 'museum', 'monument', 'stadium', 'marketplace',
                'cinema', 'park', 'bus_station', 'theatre', 'library', 'townhall', 'sports_centre'}


def words(text):
    return ' '.join(''.join(c if unicodedata.category(c)[0] in 'LMN' else ' '
                            for c in unicodedata.normalize('NFKC', text).casefold()).split())


def discovered(pack):
    # No private addresses, personal searches or manually supplied place names.
    for x, y, name, local, kind, meta in pack['places']:
        if kind not in PUBLIC_KINDS or not name:
            continue
        ident = str(meta['id'])
        yield ident if '/' in ident else 'node/' + ident, (name, x, y), local
    for ident, ring, _, name, kind, meta in pack['buildings']:
        if name and ring and (kind in PUBLIC_KINDS or meta.get('use') in PUBLIC_KINDS):
            x, y = (sum(axis) / len(axis) for axis in zip(*ring))
            yield f'way/{ident}', (name, x, y), meta.get('name:te')


def landmarks(pack, expand=False):
    points = {str(meta['id']) if '/' in str(meta['id']) else f"node/{meta['id']}": (name, x, y)
              for x, y, name, _, _, meta in pack['places']}
    for key, ring, _, name, *_ in pack['buildings']:
        if f'way/{key}' in TARGETS:
            x, y = (sum(axis) / len(axis) for axis in zip(*ring))
            points.setdefault(f'way/{key}', (name, x, y))
    targets = {key: points[key] for key in TARGETS if key in points}
    if expand:
        for key, point, _ in discovered(pack):
            targets.setdefault(key, point)
    return targets


def match(row, pack, targets, aliases=None):
    lon, lat = pack['origin']
    x, y = (row['lon'] - lon) * pack['east'], (lat - row['lat']) * 111195
    stem = row['title'][5:].rsplit('.', 1)[0].lower()
    stem = words(stem)
    # Numbered hospital series mixes facades with sensitive interior scenes.
    # Only allow reviewed numbered gate/facade views for this target.
    numbered = re.search(r' \d{1,2}$', stem)
    if numbered:
        stem = stem[:numbered.start()]
    hits = []
    for key, (name, px, py) in targets.items():
        if key == 'node/8759163871' and numbered and row['pageid'] not in (159984518, 159984605):
            continue
        distance = math.hypot(x - px / 10, y - py / 10)
        curated = key in TARGETS and re.fullmatch(TARGETS[key], stem)
        exact = aliases and any(stem in (label, label+' hyderabad', label+' exterior', label+' facade')
                                for label in aliases.get(key, ()) if len(label) >= 7 and ' ' in label)
        if (distance <= RADIUS and curated) or (distance <= 120 and exact):
            hits.append((key, name, round(distance)))
    return hits[0] if len(hits) == 1 else None


def eligible(page, since, until):
    info = page.get('imageinfo', [{}])[0]
    if info.get('mime') not in ('image/jpeg', 'image/png', 'image/webp'):
        return
    fields = {k: v['value'] for k, v in info.get('extmetadata', {}).items()}
    date = fields.get('DateTimeOriginal', '')
    # Commons renders some EXIF dates with an English month and linked note.
    exif = re.fullmatch(r'(\d{1,2}) ([A-Za-z]+) (\d{4})\s+\(according to Exif data\)',
                        re.sub('<[^>]+>', '', date))
    try:
        if exif:
            day = dt.date(int(exif[3]), list(calendar.month_name).index(exif[2]), int(exif[1]))
        elif re.fullmatch(r'\d{4}-\d\d-\d\d(?:[ T]\d\d:\d\d(?::\d\d)?Z?)?', date):
            day = dt.date.fromisoformat(date[:10])
        else:
            return
    except ValueError:
        return
    license_name = fields.get('LicenseShortName', '')
    url = re.sub(r'/deed\.en$', '', fields.get('LicenseUrl', '').rstrip('/'))
    if license_name == 'CC0':
        path = 'publicdomain/zero/1.0'
    elif re.fullmatch(r'CC BY(?:-SA)? [234]\.0|CC BY(?:-SA)? 2\.5', license_name):
        _, kind, version = license_name.lower().split()
        path = f'licenses/{kind}/{version}'
    else:
        return
    if since <= day <= until and url in (f'https://creativecommons.org/{path}', f'http://creativecommons.org/{path}'):
        return day.isoformat(), license_name


def audit(pack, since, until, query=api, expand=False):
    targets = landmarks(pack, expand)
    aliases = {key: {words(point[0]), words(local or '')} for key, point, local in discovered(pack)} if expand else {}
    files = {row['pageid']: row for row in scan(pack['bounds'], query)}
    candidates = []
    dated = set()
    seen = set()
    for page in metadata(sorted(files), query):
        pid = page['pageid']
        if pid in seen or page['title'] != files[pid]['title']:
            raise RuntimeError('Commons result changed during scan; retry')
        seen.add(pid)
        credit = eligible(page, since, until)
        if credit:
            dated.add(pid)
            hit = match(files[pid], pack, targets, aliases)
            if hit:
                key, name, metres = hit
                exterior = (pid in EXTERIORS and EXTERIORS[pid] == page['imageinfo'][0].get('sha1')
                            and match(files[pid], pack, landmarks(pack)) == hit)
                candidates.append(dict(osm=key, name=name, metres=metres, date=credit[0],
                                       license=credit[1], pageid=pid,
                                       view='exterior-preview' if exterior else 'unverified',
                                       url=f'https://commons.wikimedia.org/?curid={pid}'))
    if seen != files.keys():
        raise RuntimeError('Incomplete Commons metadata response')
    return dict(bounds=pack['bounds'], since=str(since), until=str(until), files=len(files),
                eligible=len(dated), targets=len(targets), matched=len({c['osm'] for c in candidates}),
                candidates=sorted(candidates, key=lambda c: (c['name'], c['date'], c['pageid'])))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--since', type=dt.date.fromisoformat, default=dt.date(2015, 1, 1))
    parser.add_argument('--until', type=dt.date.fromisoformat, default=dt.datetime.now(dt.timezone.utc).date())
    parser.add_argument('--json', action='store_true')
    args = parser.parse_args()
    if args.since > args.until:
        parser.error('since must not exceed until')
    result = audit(json.loads(PACK.read_text()), args.since, args.until)
    if args.json:
        print(json.dumps(result, ensure_ascii=False, indent=2))
    else:
        print('Commons', result['bounds'], args.since, 'to', args.until)
        print('{files} files | {eligible} dated + licensed | {matched}/{targets} targets'.format(**result),
              '|', len(result['candidates']), 'candidates |',
              sum(c['view'] == 'exterior-preview' for c in result['candidates']), 'exterior previews')
        for c in result['candidates']:
            print('{date} {license:12} {metres:3}m {view:16} {name} ({osm}) {url}'.format(**c))
