import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from road_match import Matcher, NORTH, main


def road(y=0, **attrs):
    return [1, [[0, y*10], [500, y*10]], 'Park Road', 6, 0, 'primary', 0, '', '', attrs]


def feature(points=((50, 0), (0, 0)), **changes):
    props = dict(id='a', name='Park Rd.', source='fixture', license='CC0', layer=0,
                 observed_at='2025-01-01', source_url='https://example.org', road_class='primary',
                 lineage=['synthetic'])
    props.update(changes)
    coords = [[78+x/100000, 17-y/NORTH] for x, y in points]
    return dict(type='Feature', geometry=dict(type='LineString', coordinates=coords), properties=props)


def review(roads, *features):
    matcher = Matcher(dict(origin=[78, 17], east=100000, roads=roads))
    return matcher.review(dict(type='FeatureCollection', features=list(features)))['records']


class RoadTest(unittest.TestCase):
    def test_reverse_and_alias(self):
        r, = review([road()], feature())
        self.assertEqual(r['status'], 'review')
        self.assertEqual(r['candidates'][0]['name_relation'], 'possible_alias')
        self.assertEqual(r['provenance']['lineage'], ['synthetic'])

    def test_parallel(self):
        roads = [road(6), road()]
        r, = review(roads, feature(((0, 3), (50, 3))))
        self.assertEqual(r['status'], 'ambiguous')
        self.assertEqual(len(r['candidates']), 2)
        r, = review(roads, feature())
        self.assertEqual(r['candidates'][0]['row'], 1)
        self.assertEqual(r['status'], 'review')

    def test_crossing_short_and_disjoint(self):
        for points in [((25, -10), (25, 10)), ((0, 0), (9, 0)), ((50, 0), (65, 0))]:
            self.assertEqual(review([road()], feature(points))[0]['status'], 'unmatched')

    def test_levels(self):
        r, = review([road(layer='1')], feature())
        self.assertEqual(r['rejected'], {'layer_mismatch': 1})
        self.assertEqual(review([road(bridge='yes')], feature())[0]['status'], 'hold')

    def test_incomplete_and_duplicates(self):
        for f in [feature(layer=None), feature(license=''), feature(observed_at='unknown'),
                  feature(road_class='service'), feature(source_url='bad')]:
            self.assertEqual(review([road()], f)[0]['status'], 'hold')
        rows = review([road()], feature(), feature(name='Other'))
        self.assertEqual([r['status'] for r in rows], ['hold', 'hold'])
        self.assertEqual(rows[1]['candidates'][0]['name_relation'], 'conflict')
        self.assertEqual(rows[1]['candidates'][0]['current_name'], 'Park Road')

    def test_invalid(self):
        for points in [(), ((1, 2), (1, 2)), ((0, 100000000), (1, 0))]:
            self.assertEqual(review([road()], feature(points))[0]['status'], 'invalid_geometry')

    def test_cli_preserves_conflict_and_refuses_overwrite(self):
        with TemporaryDirectory(dir='tools', prefix='road_match_') as tmp:
            base, incoming, out = (Path(tmp)/name for name in ('base', 'incoming', 'out'))
            base.write_text(json.dumps(dict(origin=[78, 17], east=100000, roads=[road()],
                                            source='fixture', timestamp='2025-01-01')))
            incoming.write_text(json.dumps(dict(type='FeatureCollection', features=[feature(name='Other')])))
            with patch('sys.argv', ['road_match', str(incoming), str(out), '--map', str(base)]):
                main()
                self.assertEqual(json.loads(out.read_text())['counts'], {'hold': 1})
                with self.assertRaises(FileExistsError):
                    main()
            self.assertEqual(json.loads(base.read_text())['roads'][0][2], 'Park Road')


if __name__ == '__main__':
    unittest.main()
