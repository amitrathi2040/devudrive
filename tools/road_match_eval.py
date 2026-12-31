"""Public-map controls: hide labels, then remove the entire expected way."""
import argparse
from collections import Counter
from pathlib import Path

from shapely.affinity import translate

from road_match import Matcher, NORTH, load


def evaluate(data):
    matcher = Matcher(data)
    lon, lat = data['origin']
    cases = [(i, row[2]) for i, row in enumerate(data['roads']) if row[2]]
    for i, _ in cases:
        data['roads'][i][2] = ''
    results = []
    for mode in ('Self-match', 'Reversed + 2 m east', 'Expected way removed'):
        counts = Counter()
        for i, name in cases:
            row = data['roads'][i]
            line = matcher.lines[i]
            if mode != 'Self-match':
                line = translate(line.reverse(), xoff=2)
            coords = [[lon+x/data['east'], lat-y/NORTH] for x, y in line.coords]
            p = dict(id=i, name=name, source=data['source'], license='ODbL 1.0',
                     source_url=f'https://www.openstreetmap.org/way/{row[0]}',
                     observed_at=data['timestamp'], road_class=row[5], layer=row[9].get('layer', 0))
            f = dict(type='Feature', geometry=dict(type='LineString', coordinates=coords), properties=p)
            exclude = row[0] if mode == 'Expected way removed' else None
            record = matcher.review(dict(type='FeatureCollection', features=[f]), exclude)['records'][0]
            status = record['status']
            if status == 'review':
                status = 'correct' if record['candidates'][0]['row'] == i else 'wrong'
            counts[status] += 1
        print(mode, len(cases), dict(counts))
        results.append((mode, counts))
    return results


def graphic(results, path, digest):
    from PIL import Image, ImageDraw, ImageFont
    image = Image.new('RGB', (1200, 610), '#102237')
    draw = ImageDraw.Draw(image)

    def label(x, y, value, size=25, color='white'):
        font = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf', size)
        draw.text((x, y), value, font=font, fill=color)

    label(48, 32, 'Kachiguda  /  Road matching controls', 42)
    n = sum(results[0][1].values())
    label(50, 98, f'{n} named rows masked   •   Exact row recovery   •   Map SHA-256 {digest[:12]}', 26)
    colors = dict(correct='#57ddbe', wrong='#ff9481', ambiguous='#efca73', hold='#d6baff', unmatched='#a2b8ce')
    for j, (key, color) in enumerate(colors.items()):
        label(445+j*145, 175, key, 23, color)
    for i, (mode, counts) in enumerate(results):
        y = 223 + i*88
        label(50, y, mode, 26)
        x = 50
        for j, (key, color) in enumerate(colors.items()):
            label(445+j*145, y, str(counts[key]), 28, color)
            width = counts[key]*1100/n
            if width:
                draw.rectangle((x, y+44, x+width, y+55), fill=color)
            x += width
    label(50, 500, 'Same-source controls only. Independent names verified: 0. No edits applied.', 26)
    label(50, 552, '© OpenStreetMap contributors  /  ODbL 1.0   •   Removed-way test also uses the offset.', 22, '#a2b8ce')
    with path.open('xb') as out:
        image.save(out, 'JPEG', quality=94)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--graphic', type=Path)
    args = parser.parse_args()
    data, digest = load(Path('public/kachiguda.json'))
    print(digest)
    results = evaluate(data)
    if args.graphic:
        graphic(results, args.graphic, digest)
