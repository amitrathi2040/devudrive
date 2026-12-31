"""Offline integration checks. All bytes and mock photo records are fictional."""
import hashlib
import io
import json
import tempfile
import unittest
from copy import deepcopy
from pathlib import Path

from PIL import Image

from facade import REVIEWS, prepare
from facade_demo import sample


class FacadeTests(unittest.TestCase):
    def setUp(self):
        self.job, self.raw = sample()
        tmp = tempfile.TemporaryDirectory(dir=Path.cwd())
        self.addCleanup(tmp.cleanup)
        self.out = Path(tmp.name)/'result'

    def reject(self, target, **cases):
        for field, values in cases.items():
            for value in values:
                with self.subTest(field=field, value=value):
                    job = deepcopy(self.job)
                    obj = job
                    for key in target:
                        obj = obj[key]
                    obj[field] = value
                    with self.assertRaises(ValueError):
                        prepare(job, self.raw, self.out)
                    self.assertFalse(self.out.exists())

    def test_geometry_and_landmarks(self):
        prepare(self.job, self.raw, self.out)
        meta = json.loads((self.out/'manifest.json').read_text())
        self.assertEqual(meta['source'], self.job['source'])
        self.assertEqual(meta['wall']['leftDm'], [30072, -10404])
        self.assertAlmostEqual(meta['wall']['widthM'], 12.4523, places=4)
        path = self.out/meta['texture']['file']
        self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(), meta['texture']['sha256'])
        with Image.open(path) as image:
            self.assertEqual(image.size, (797, 320))
            for x, color in zip((54, 309, 564), ((179, 76, 50), (18, 106, 108), (50, 81, 122))):
                for y, expected in [(55, color), (170, (107, 163, 171)), (310, (108, 113, 114))]:
                    self.assertTrue(all(abs(a-b) < 10 for a, b in zip(image.getpixel((x, y)), expected)))
        with self.assertRaises(FileExistsError):
            prepare(self.job, self.raw, self.out)

    def test_mock_photo_attribution_and_exif(self):
        buf = io.BytesIO()
        exif = Image.Exif()
        exif[274], exif[315] = 6, 'discard fixture tag'
        with Image.open(io.BytesIO(self.raw)) as image:
            image.transpose(Image.Transpose.ROTATE_90).save(buf, 'JPEG', exif=exif)
        raw = buf.getvalue()
        self.job['source'].update(kind='commons-photo', license='CC-BY-4.0',
                                  item='https://commons.wikimedia.org/wiki/File:Mock_fixture_66.jpg',
                                  sha256=hashlib.sha256(raw).hexdigest())
        prepare(self.job, raw, self.out)
        meta = json.loads((self.out/'manifest.json').read_text())
        self.assertEqual(meta['source'], self.job['source'])
        self.assertEqual(meta['licenseUrl'], 'https://creativecommons.org/licenses/by/4.0/')
        with Image.open(self.out/'wall.jpg') as image:
            self.assertFalse(image.getexif())

    def test_hidden_pixels(self):
        buf = io.BytesIO()
        Image.new('RGBA', (960, 510), (255, 0, 0, 0)).save(buf, 'PNG')
        raw = buf.getvalue()
        self.job['source']['sha256'] = hashlib.sha256(raw).hexdigest()
        with self.assertRaisesRegex(ValueError, 'opaque'):
            prepare(self.job, raw, self.out)
        self.assertFalse(self.out.exists())

    def test_rights(self):
        self.reject(['source'], author=[' ', 'unknown'], date=['2025-02-29', '2999-01-01'],
                    license=['CC-BY-NC-4.0', 'CC-BY-ND-4.0', 'CC-BY-SA-4.0', ''],
                    kind=['maps'], sha256=['0'*64], review=[{}])
        self.reject(['source', 'review'], **{k: [False, 'true', 1] for k in REVIEWS})
        self.job['source']['kind'] = 'commons-photo'
        self.reject(['source'], item=['tools/facade_demo.py', 'https://example.com/File:a.jpg',
                                     'https://commons.wikimedia.org/wiki/File:a.jpg?token=1'])

    def test_registration(self):
        lon, lat, _ = self.job['camera']
        self.reject([], packTimestamp=['stale'], way=[-1, 356505433], edge=[-1, 0, 4],
                    edgeDm=[self.job['edgeDm'][::-1]], heightM=[0, float('nan')],
                    camera=[[lat, lon, 133], [lon, lat, 313], [lon, lat, float('nan')],
                            [78.4983562, 17.3892653, 313]])

    def test_invalid_patch(self):
        a, b, c, d = self.job['cornersPx']
        self.reject([], cornersPx=[[a, b, c], [a, c, b, d], [a, b, b, d],
                                   [a, b, [200, 150], d], [[-1, 0], b, c, d]])


if __name__ == '__main__':
    unittest.main()
