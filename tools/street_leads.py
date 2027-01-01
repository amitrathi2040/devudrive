"""Discover Commons files by public locality, including records without camera coordinates."""
import argparse
import datetime as dt
import json
import re
import time
from collections import Counter
from urllib.error import URLError

import commons


def searches(pack):
    names = {p[2] for p in pack['places'] if p[4] in ('neighbourhood', 'suburb') and p[2]}
    names.update(n.replace('Bazaar', 'Bazar') for n in list(names) if 'Bazaar' in n)
    names.update(['Kachiguda', 'కాచిగూడ'])
    return sorted(names)


def discover(names, query=commons.api):
    files, incomplete = set(), []
    for name in names:
        # One bounded search per mapped locality. Broad queries can be noisy.
        term = name if name in ('Kachiguda', 'Kacheguda', 'కాచిగూడ') else f'"{name}" Hyderabad'
        try:
            for attempt in range(3):
                try:
                    data = query(list='search', srnamespace=6, srsearch=term, srlimit=100, srprop='')
                    break
                except RuntimeError as error:
                    if str(error) != 'cirrussearch-too-busy-error' or attempt == 2:
                        raise
                    time.sleep(3 * 2**attempt)
            files.update(row['pageid'] for row in data['query']['search'])
            if 'continue' in data:
                incomplete.append((name, 'first 100 only'))
        except (RuntimeError, URLError, TimeoutError) as error:
            incomplete.append((name, str(error)[:80]))
    return files, incomplete


def report(files, query=commons.api):
    counts = Counter()
    today = dt.datetime.now(dt.timezone.utc).date()
    for page in commons.metadata(sorted(files), query):
        credit = commons.eligible(page, dt.date(2015, 1, 1), today)
        if not credit:
            continue
        counts['eligible'] += 1
        title = commons.words(page['title'])
        if not re.search(r'\b(road|street|junction|hospital|mandir|temple|market|baza+r|facade|entrance|police station|bus station|church|mosque|cinema|statue|theatre|tower|bridge|gate)\b|మందిర్|ఆలయ|వీధి', title):
            continue
        if re.search(r'\b(train|passenger|express|railway junction|locomotive|interior|portrait|patient|ward|surgery)\b', title):
            continue
        # Do not emit names, addresses or photos. Dates and licences are metadata claims.
        counts['leads'] += 1
        print(*credit, 'https://commons.wikimedia.org/?curid=' + str(page['pageid']))
    return counts


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--all', action='store_true', help='include all mapped neighbourhoods and suburbs')
    args = parser.parse_args()
    names = searches(json.loads(commons.PACK.read_text()))
    if not args.all:
        names = [n for n in names if n.startswith(('Kach', 'Chappal ', 'కాచిగూడ'))]
    files, incomplete = discover(names)
    print(len(names), 'queries;', len(files), 'unique results; partial or unavailable:', incomplete)
    print(dict(report(files)))
