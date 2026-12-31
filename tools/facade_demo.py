"""Generate an original, fictional shop row and its example intake record."""
import hashlib
import io
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw

from facade import REVIEWS, homography


def sample():
    wall = Image.new('RGB', (800, 320), '#f5dbad')
    draw = ImageDraw.Draw(wall)
    draw.rectangle((0, 0, 800, 14), '#334952')
    draw.rectangle((0, 300, 800, 320), '#6c7172')
    for x, color in zip((24, 280, 536), ('#b34c32', '#126a6c', '#32517a')):
        draw.rectangle((x, 34, x+240, 299), '#263946')
        draw.rectangle((x, 34, x+240, 97), color)
        draw.ellipse((x+99, 46, x+141, 88), '#ffe2a6')
        for i in range(12):
            draw.rectangle((x+i*20, 98, x+i*20+19, 129), color if i % 2 else '#fff4dd')
        draw.rectangle((x+9, 141, x+154, 274), '#6ba3ab')
        draw.rectangle((x+167, 141, x+230, 297), '#a7c8bf')
        draw.line((x+81, 141, x+81, 274), '#263946', 6)
        draw.line((x+9, 220, x+154, 220), '#263946', 6)
        draw.rectangle((x+174, 216, x+178, 248), '#263946')
    corners = [[74, 43], [900, 135], [870, 389], [104, 452]]
    matrix = homography(corners, [(0, 0), (800, 0), (800, 320), (0, 320)])
    scene = Image.new('RGB', (960, 510), '#b1d4e0')
    ImageDraw.Draw(scene).polygon([(0, 460), (960, 380), (960, 510), (0, 510)], '#777c84')
    projected = wall.convert('RGBA').transform(scene.size, Image.Transform.PERSPECTIVE, matrix,
                                                Image.Resampling.BICUBIC)
    scene.paste(projected, mask=projected)
    buffer = io.BytesIO()
    scene.save(buffer, 'JPEG', quality=95, subsampling=0)
    raw = buffer.getvalue()
    job = {'packTimestamp': '2026-12-31T08:36:07Z', 'way': 356505638, 'edge': 3,
           'edgeDm': [[29987, -10313], [30072, -10404]],
           'camera': [78.49824312347222, 17.38936597868609, 133],
           'heightM': 5, 'heightBasis': 'estimated', 'cornersPx': corners,
           'source': {'kind': 'synthetic', 'item': 'tools/facade_demo.py',
                      'author': 'Devu Drive synthetic fixture', 'date': '2026-12-31',
                      'license': 'CC0-1.0', 'notices': 'Fictional artwork only; no field evidence.',
                      'sha256': hashlib.sha256(raw).hexdigest(), 'review': dict.fromkeys(REVIEWS, True)}}
    return job, raw


if __name__ == '__main__':
    directory = Path(sys.argv[1])
    directory.mkdir(exist_ok=False)
    job, raw = sample()
    (directory/'before.jpg').write_bytes(raw)
    (directory/'job.json').write_text(json.dumps(job, indent=2, sort_keys=True)+'\n')
