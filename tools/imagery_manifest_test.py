"""Offline checks for the imagery licence gate."""
import datetime
import runpy
import unittest
from pathlib import Path

gate = runpy.run_path(str(Path(__file__).with_name('imagery_manifest.py')))
TODAY = datetime.date(2027, 1, 1)


def entry(**changes):
    base = dict(source='fixture', permalink='https://example.org/1', license='CC BY-SA 4.0', creator='someone',
                captured='2026-06-01', lat=17.3894, lon=78.4914, heading=90)
    base.update(changes)
    return base


class Gate(unittest.TestCase):
    def test_accepts_share_alike_with_duty(self):
        accepted, rejected = gate['review']([entry()], TODAY)
        self.assertEqual(rejected, [])
        self.assertEqual(accepted[0]['duty'], 'attribution, share-alike')
        self.assertFalse(accepted[0]['stale'])

    def test_rejects_non_commercial_missing_creator_and_http(self):
        _, rejected = gate['review']([entry(license='CC BY-NC-SA 4.0'), entry(creator=''),
                                      entry(permalink='http://example.org')], TODAY)
        self.assertIn('not reusable', rejected[0][1][0])
        self.assertEqual(rejected[1][1], ['missing creator'])
        self.assertEqual(rejected[2][1], ['permalink must be https'])

    def test_flags_old_and_unaligned(self):
        accepted, _ = gate['review']([entry(captured='2017-12-29', heading=None)], TODAY)
        self.assertTrue(accepted[0]['stale'])
        self.assertFalse(accepted[0]['aligned'])


if __name__ == '__main__':
    unittest.main()
