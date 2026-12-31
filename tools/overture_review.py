"""Summarize a #68 matcher report and render its aggregate review diagram."""
import argparse
from collections import Counter
import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

from overture import way_ids


def render(report, output):
    records = report['records']
    top = [(r, r['candidates'][0]) for r in records if r['candidates']]
    print(Counter((r['status'], c['name_relation'], c['way'] in way_ids(r['provenance']))
                  for r, c in top))
    print('Distinct unnamed top rows:', len({c['row'] for _, c in top if not c['current_name']}))
    image = Image.new('RGB', (1120, 590), '#f4f6fb')
    draw = ImageDraw.Draw(image)

    def label(x, y, text, size, color='#162542'):
        draw.text((x, y), text, font=ImageFont.truetype('Arial.ttf', size), fill=color)

    label(46, 32, 'Kachiguda  /  Overture road names', 40)
    release = records[0]['provenance']['lineage']['release']
    label(48, 94, f'{release}    •    {len(records):,} named segments    •    Matcher outcomes', 26)
    x = 48
    for i, (status, count) in enumerate(sorted(report['counts'].items(), key=lambda item: -item[1])):
        color = {'hold': '#946016', 'unmatched': '#516582', 'review': '#007564', 'ambiguous': '#833b86'}[status]
        end = x + 1024 * count / len(records)
        draw.rectangle((x, 154, end, 203), fill=color)
        label(48 + 260*i, 225, f'{count:,}  {status}', 25, color)
        x = end
    label(48, 302, 'Top-ranked rows by name comparison', 30)
    relations = Counter(c['name_relation'] for _, c in top)
    for i, (key, count) in enumerate(relations.most_common()):
        label(48 + 260*i, 366, str(count), 36)
        label(48 + 260*i, 413, key.replace('_', ' '), 23)
    label(48, 482, 'Includes holds and ties. Shared OSM lineage is not independent verification.', 24)
    label(48, 540, '© OpenStreetMap contributors, Overture Maps Foundation  /  ODbL 1.0', 20)
    output.parent.mkdir(exist_ok=True, parents=True)
    image.save(output, quality=92)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('report', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    render(json.loads(args.report.read_text()), args.output)
