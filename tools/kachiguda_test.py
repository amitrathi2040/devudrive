"""Offline regression tests for the road bake and Ward audit graph."""
import json
import unittest
from contextlib import redirect_stdout
from importlib import import_module
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from shapely import Point, Polygon, box

import kachiguda

network = import_module('ward-network').network

# Bent way A-B-C, in metres east and south of the pack origin.
POINTS = [(0, 0), (10, -5), (30, 0)]
A, B, C = (0, 0), (100, -50), (300, 0)  # packed decimetres


def gates(*tagged):
    lon, lat = kachiguda.ORIGIN
    nodes = [dict(type='node', id=i, lon=lon + i / kachiguda.EAST, lat=lat, tags=dict(barrier='gate', **tags))
             for i, tags in enumerate(tagged, 1)]
    road = dict(type='way', id=99, tags=dict(highway='service'),
                geometry=[dict(lon=lon + x / kachiguda.EAST, lat=lat - y / kachiguda.NORTH) for x, y in POINTS])
    ward = ('Fixture', box(-10, -10, 40, 10), 'fixture')
    with TemporaryDirectory() as directory, \
            patch.object(kachiguda, 'boundary', return_value=ward), \
            patch.object(kachiguda, 'neighborhood', return_value=[*nodes, road]):
        output = Path(directory) / 'gates.json'
        with patch.object(kachiguda, 'named_source', return_value=[]):
            kachiguda.extract(1, output)
        data = json.loads(output.read_text(encoding='utf-8'))
    return [[x for x, _ in data[key]] for key in ('gates', 'openGates')]


def bake(highway='service', key='roads', **tags):
    lon, lat = kachiguda.ORIGIN
    geometry = [dict(lon=lon + x / kachiguda.EAST, lat=lat - y / kachiguda.NORTH)
                for x, y in POINTS]
    way = dict(type='way', id=1, geometry=geometry, tags=dict(highway=highway, **tags))
    # Coverage needs at least one road beside a baked path.
    ways = [way] if key == 'roads' else [way, {**way, 'id': 2, 'tags': dict(highway='service')}]
    ward = ('Fixture', box(-10, -10, 40, 10), 'fixture')
    with TemporaryDirectory() as directory, \
            patch.object(kachiguda, 'boundary', return_value=ward), \
            patch.object(kachiguda, 'neighborhood', return_value=ways):
        output = Path(directory) / 'roads.json'
        with patch.object(kachiguda, 'named_source', return_value=[]):
            kachiguda.extract(1, output)
        road, = json.loads(output.read_text(encoding='utf-8'))[key]
    road[1] = list(map(tuple, road[1]))
    return road


class PlaceBakeTest(unittest.TestCase):
    def test_area_identity_privacy_and_containment(self):
        lon,lat = kachiguda.ORIGIN
        ring = [dict(lon=lon+x/10000,lat=lat+y/10000)
                for x,y in [(0,0),(3,0),(3,1),(1,1),(1,3),(0,3),(0,0)]]
        tags = dict(name='Fixture', amenity='hospital', phone='omit')
        way = dict(type='way', id=1, geometry=ring, tags=tags)
        node = dict(type='node', id=1, lon=lon+.0002, lat=lat+.0002, tags=tags)
        rows = [way,node,dict(node,id=2,tags=dict(name='Unknown')),
                dict(node,id=3,tags=dict(tags,access='private')),
                dict(node,id=4,tags=dict(name='Home',landuse='residential')),
                dict(way,id=5,geometry=ring[:-1]),dict(way,id=6)]
        data = dict(places=[], roads=[], buildings=[[6]])
        kachiguda.supplement(data, rows)
        kachiguda.supplement(data, rows)
        self.assertEqual([p[5] for p in data['places']], [dict(id=i,business=False) for i in (1,'way/1')])
        x,z = data['places'][1][:2]
        polygon = Polygon([kachiguda.xy(p) for p in ring])
        self.assertTrue(polygon.contains(Point(x / 10, z / 10)))
        data['places'] = []
        node['lon'] = lon+.00005
        self.assertEqual(kachiguda.supplement(data, rows), {'way/1'})
        self.assertEqual(len(data['places']), 1)


class RoadBakeTest(unittest.TestCase):
    def test_reverse_oneway(self):
        road = bake(oneway='-1')
        self.assertEqual(road[1], [C, B, A])
        self.assertEqual(road[4], 1)
        self.assertEqual(road[6], 0)
        self.assertEqual(road[-1]['oneway'], '-1')
        _, out, back = network([road], set(), C)
        self.assertEqual(out, {C, B, A})
        self.assertEqual(back, {C})

    def test_forward_oneway(self):
        road = bake(oneway='yes')
        self.assertEqual(road[1], [A, B, C])
        _, out, back = network([road], set(), A)
        self.assertEqual(out, {A, B, C})
        self.assertEqual(back, {A})

    def test_public_two_way(self):
        road = bake(access='yes', motor_vehicle='yes')
        self.assertEqual(road[1], [A, B, C])
        self.assertEqual(road[4], 0)
        self.assertEqual(road[6], 0)
        _, out, back = network([road], set(), A)
        self.assertEqual(out, {A, B, C})
        self.assertEqual(back, out)

    def test_restricted_ways_excluded(self):
        for key in ('access', 'motor_vehicle'):
            for value in ('private', 'no'):
                with self.subTest(key=key, value=value):
                    road = bake(**{key: value})
                    self.assertEqual(road[6], 1)
                    self.assertEqual(network([road], set(), B), ([], {B}, {B}))

    def test_mode_permissions_and_layers_kept(self):
        tags = dict(access='private', foot='no', bicycle='no', layer='1', level='2', bridge='yes', note='x')
        kind, coords, kept = bake('footway', 'paths', **tags)
        self.assertEqual((kind, list(map(tuple, coords))), ('footway', [A, B, C]))
        self.assertEqual(kept, {k: v for k, v in tags.items() if k != 'note'})
        road = bake('residential', foot='no', inline_skates='no', bus='no', level='1')
        self.assertEqual({k: road[-1][k] for k in ('foot', 'inline_skates', 'bus', 'level')},
                         dict(foot='no', inline_skates='no', bus='no', level='1'))


class GateBakeTest(unittest.TestCase):
    def test_public_gates_stay_open(self):
        closed, open_ = gates({}, dict(access='private'), dict(access='no'), dict(access='permissive'), dict(access='yes'))
        self.assertEqual(closed, [10, 20, 30])
        self.assertEqual(open_, [40, 50])


class FittedWidthBakeTest(unittest.TestCase):
    def test_fitted_width_replaces_class_estimate_only(self):
        with patch.dict(kachiguda.FITTED, {1: dict(width=3.6, estimate=5.4)}):
            self.assertEqual(bake(highway='residential')[3:9:5], [3.6, 'footprints'])
            self.assertEqual(bake(highway='residential', width='6')[3:9:5], [6.0, 'width'])
        self.assertEqual(bake()[8], 'class')


if __name__ == '__main__':
    with redirect_stdout(StringIO()):
        unittest.main(verbosity=2)
