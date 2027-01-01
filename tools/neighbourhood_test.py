"""Offline tests for per-neighbourhood footprint-fitted widths (#22)."""
import copy
import json
import unittest

import neighbourhood

RULE = dict(percentile=10, margin=.3, minWidth=3.2, minChange=.4, kinds=['residential'])
HOOD = dict(id=9, bounds=[0, -50, 200, 50], rule=RULE)


def square(x0, z0, x1, z1):
    return [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]]


def road(way, z, width=5.4, source='class'):
    return [way, [[0, z * 10], [1000, z * 10]], '', width, 0, 'residential', 0, '', source, {}]


def pack():
    # Way 1 runs between buildings 2 m either side of its centreline; way 2 (z = 30 m) is open.
    buildings = [[10, square(100, 20, 900, 200), 0, '', 'yes', {}],
                 [11, square(100, -200, 900, -20), 0, '', 'yes', {}]]
    data = dict(roads=[road(1, 0), road(2, 30), road(3, 40, 6, 'width')], buildings=buildings, asphalt=[], edges=[])
    far = [[[3000, 3000], [3100, 3000], [3000, 3100]]]
    data['asphalt'] = far + neighbourhood.surfaces_for(data['roads'], neighbourhood.box(-10, -50, 210, 50))[0]
    return data


class FitTest(unittest.TestCase):
    def test_narrows_only_estimates_between_footprints(self):
        widths, leads = neighbourhood.fit(pack(), HOOD)
        self.assertEqual(list(widths), ['1'])
        self.assertEqual(widths['1']['width'], 3.4)  # 2 * (2.0 m clearance - 0.3 m margin)
        self.assertEqual(widths['1']['estimate'], 5.4)
        self.assertEqual(leads, [])

    def test_flags_footprints_inside_minimum_lane(self):
        data = pack()
        data['buildings'][0][1] = square(100, 10, 900, 200)
        widths, leads = neighbourhood.fit(data, HOOD)
        self.assertEqual(widths['1']['width'], 3.2)
        self.assertEqual([lead['way'] for lead in leads], [1])


class ApplyTest(unittest.TestCase):
    def test_applies_once_and_keeps_distant_surfaces(self):
        data = pack()
        hood = dict(HOOD, widths=neighbourhood.fit(data, HOOD)[0])
        before = copy.deepcopy(data)
        self.assertEqual(neighbourhood.apply(data, [hood]), 1)
        self.assertEqual(data['roads'][0][3:9:5], [3.4, 'footprints'])
        self.assertEqual(data['roads'][1:], before['roads'][1:])
        self.assertIn(before['asphalt'][0], data['asphalt'])
        area = lambda tris: sum(neighbourhood.Polygon([(x / 10, z / 10) for x, z in t]).area for t in tris)
        self.assertLess(area(data['asphalt']), area(before['asphalt']) - 150)
        again = copy.deepcopy(data)
        self.assertEqual(neighbourhood.apply(again, [hood]), 0)
        self.assertEqual(again, data)


class ManifestTest(unittest.TestCase):
    def test_neighbourhoods_do_not_refit_each_other(self):
        hoods = json.loads(neighbourhood.MANIFEST.read_text(encoding='utf-8'))
        rows = {str(r[0]): r for r in json.loads(neighbourhood.PACK.read_text(encoding='utf-8'))['roads']}
        seen = set()
        for hood in hoods:
            ways = set(hood['widths'])
            self.assertFalse(ways & seen, hood['id'])
            seen |= ways
            for way, fitted in hood['widths'].items():
                self.assertEqual((rows[way][3], rows[way][8]), (fitted['width'], 'footprints'), way)
            for way, _ in hood['views']:
                self.assertIn(str(way), ways)


if __name__ == '__main__':
    unittest.main(verbosity=2)
