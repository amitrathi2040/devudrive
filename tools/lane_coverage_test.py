"""Offline checks for lane_coverage direction and bin assignment."""
import runpy
import unittest
from pathlib import Path

from shapely import LineString

lane = runpy.run_path(str(Path(__file__).with_name('lane_coverage.py')))
DATA = {'origin': [78.0, 17.0], 'east': 106000.0}
# 100 m eastward line; x in decimetres east, y south, so lat stays 17.0.
LINE = {'test': LineString([(0, 0), (1000, 0)])}


def point(metres, **prop):
    return 17.0, 78.0 + metres * 10 / (DATA['east'] * 10), {'captured_at': 1514505600000, 'sequence_id': 's', **prop}


class LaneCoverage(unittest.TestCase):
    def run_one(self, *points):
        return lane['measure'](list(points), DATA, LINE)['test']

    def test_heading_sets_direction_and_bin(self):
        row = self.run_one(point(10, compass_angle=92), point(60, compass_angle=268))
        self.assertEqual(row['forward']['covered'], [0])
        self.assertEqual(row['reverse']['covered'], [2])
        self.assertEqual(row['forward']['dates'], ['2017-12-29'])

    def test_panorama_counts_both_ways_and_cross_view_is_unaligned(self):
        row = self.run_one(point(30, is_pano=True), point(80, compass_angle=0))
        self.assertEqual(row['forward']['covered'], [1])
        self.assertEqual(row['reverse']['covered'], [1])
        self.assertEqual(row['unaligned']['covered'], [3])

    def test_far_points_are_ignored(self):
        lat, lon, prop = point(50, compass_angle=90)
        row = self.run_one((lat + 0.0005, lon, prop))
        self.assertEqual(row['forward']['images'], 0)


if __name__ == '__main__':
    unittest.main()
