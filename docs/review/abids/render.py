"""Render matched coverage views with Pillow: python3 docs/review/abids/render.py BASE_SHA."""
import json
from pathlib import Path
import subprocess
import sys

from PIL import Image, ImageDraw, ImageFont

out = Path(__file__).resolve().parent
path = 'public/kachiguda.json'
before = json.loads(subprocess.check_output(['git', 'show', f'{sys.argv[1]}:{path}'], cwd=out.parents[2]))
after = json.loads((out.parents[2] / path).read_bytes())


def point(x, z):
    return round(200 + .03*x), round(863 + .03*z)


def render(label, data):
    image = Image.new('RGB', (1480, 1070), '#122333')
    draw = ImageDraw.Draw(image)

    def text(x, y, value, size, color='white'):
        font = ImageFont.truetype(sys.argv[2] if len(sys.argv)>2 else 'Arial.ttf', size)
        draw.text((x,y), value, font=font, fill=color,
                  stroke_width=2, stroke_fill='#122333')

    w,s,e,n = data['bounds']
    def project(lon, lat):
        return point((lon-data['origin'][0])*data['east']*10, (data['origin'][1]-lat)*1111950)

    draw.rectangle([project(w,n),project(e,s)], '#20394a', '#7fe3eb', 3)
    for _, ring, *_ in data['buildings']:
        draw.polygon([point(*p) for p in ring], '#536e80')
    for _, line, _, width, *_ in data['roads']:
        draw.line([point(*p) for p in line], '#f1f1dc', max(1,round(.3*width)))
    for polygon in data['ward']['polygons']:
        for ring in polygon:
            draw.line([point(*p) for p in ring], '#ffb549', 4)
    for x,z,name,_,_,meta in data['places']:
        if meta['id'] in (2261561636,2460493707):
            u,v = point(x,z)
            draw.ellipse((u-7,v-7,u+7,v+7), '#ffb549', 'black')
            text(u+12,v-16,name,26)
    text(40,22,f'{label.upper()}   /   Abids to Kachiguda',34)
    text(865,31,f"{len(data['roads']):,} road records    {len(data['buildings']):,} buildings",24)
    text(40,1016,'Extract extent',21,'#7fe3eb')
    text(225,1016,'Ward 80',21,'#ffb549')
    text(390,1016,'North up',21)
    draw.line((540,1030,690,1030),'white',4)
    text(705,1016,'500 m',21)
    text(995,1016,'© OpenStreetMap contributors, ODbL 1.0',20)
    image.save(out / f'{label}.jpg', quality=92, subsampling=0)


render('before', before)
render('after', after)
