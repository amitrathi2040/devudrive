"""Gate street imagery into Devu Drive only when its licence and metadata allow reuse.

Reads a manifest (JSON list) of candidate images, rejects any entry whose licence,
creator, permalink, capture date or position is missing or not reusable in a
public browser game, and reports per-lane, per-direction coverage of the
accepted entries with tools/lane_coverage.py. It never downloads an image.

  python3 tools/imagery_manifest.py docs/review/rights-cleared/manifest.json
"""
import argparse
import datetime
import json
import runpy
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
# Licences that allow adapted redistribution in a public game, with the duty they carry.
ALLOWED = {
    'CC0': 'none',
    'PD': 'none',
    'CC BY 4.0': 'attribution',
    'CC BY 3.0': 'attribution',
    'CC BY-SA 4.0': 'attribution, share-alike',
    'CC BY-SA 3.0': 'attribution, share-alike',
}
REQUIRED = ('source', 'permalink', 'license', 'creator', 'captured', 'lat', 'lon')
MAX_AGE_YEARS = 5


def review(entries, today):
    accepted, rejected = [], []
    for entry in entries:
        problems = [f'missing {key}' for key in REQUIRED if entry.get(key) in (None, '')]
        licence = entry.get('license', '')
        if licence and licence not in ALLOWED:
            problems.append(f'licence {licence} not reusable (NC, ND, proprietary or unknown)')
        if not str(entry.get('permalink', '')).startswith('https://'):
            problems.append('permalink must be https')
        try:
            when = datetime.date.fromisoformat(str(entry.get('captured')))
        except ValueError:
            when = None
            problems.append('captured must be YYYY-MM-DD')
        if problems:
            rejected.append((entry, problems))
            continue
        entry = dict(entry, duty=ALLOWED[licence],
                     stale=(today - when).days > MAX_AGE_YEARS * 365,
                     aligned=entry.get('heading') is not None)
        accepted.append(entry)
    return accepted, rejected


def coverage(accepted):
    lane = runpy.run_path(str(ROOT / 'tools/lane_coverage.py'))
    data = json.loads((ROOT / 'public/kachiguda.json').read_text())
    points = []
    for e in accepted:
        stamp = datetime.datetime.fromisoformat(e['captured']).replace(tzinfo=datetime.timezone.utc).timestamp() * 1000
        points.append((e['lat'], e['lon'], {'captured_at': stamp, 'compass_angle': e.get('heading'),
                                             'is_pano': bool(e.get('panorama')), 'sequence_id': e['permalink']}))
    return lane['measure'](points, data, lane['samples'](data))


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('manifest', type=Path)
    parser.add_argument('--today', default=str(datetime.date.today()))
    args = parser.parse_args()
    accepted, rejected = review(json.loads(args.manifest.read_text()), datetime.date.fromisoformat(args.today))
    for e in accepted:
        flags = ', '.join(f for f, on in (('stale', e['stale']), ('no heading', not e['aligned'])) if on) or 'ok'
        print(f"ACCEPT {e['license']:<13} {e['captured']} {e['creator']:<16} {flags:<10} {e['permalink']}")
    for e, problems in rejected:
        print(f"REJECT {e.get('permalink', e.get('title', '?'))}: {'; '.join(problems)}")
    for name, row in coverage(accepted).items():
        summary = {w: f"{row[w]['bins_covered']}/{row['bins']}" for w in ('forward', 'reverse', 'unaligned')}
        print(f'{name}: {summary}')
    return 1 if rejected else 0


if __name__ == '__main__':
    sys.exit(main())
