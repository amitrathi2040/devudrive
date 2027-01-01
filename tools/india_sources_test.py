"""Offline source coverage tests using synthetic roads in decimetres."""
import runpy
import unittest
from pathlib import Path

from shapely import box

audit = runpy.run_path(str(Path(__file__).with_name('india-sources.py')))['audit']


def road(way, start=-10, end=110, name='', te='', restricted=False):
    return [way, [(start, 5), (end, 5)], name, 0, 0, '', restricted, '', '', {'name:te': te}]


class Coverage(unittest.TestCase):
    def test_clipping_and_priority(self):
        rows = [road(1, end=0), road(2, restricted=True), road(3, end=20),
                road(4, name='  '), road(5, start=101)]
        result = audit(rows, box(0, 0, 100, 10))
        self.assertEqual(result['missing_way_ids'], [4, 3])
        self.assertEqual(result['metres'], 12)

    def test_languages_overlap(self):
        rows = [road(1, te='వీధి'), road(2, name='Test', te='వీధి'), road(3, te=' ')]
        result = audit(rows, box(0, 0, 100, 10))
        self.assertEqual((result['primary'], result['telugu'], result['labelled']), (1, 2, 2))
        self.assertEqual(result['labelled_metres'], 20)
        self.assertEqual(result['missing_way_ids'], [3])


if __name__ == '__main__':
    unittest.main()
