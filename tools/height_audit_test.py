"""Offline checks for evidence counting and provenance."""
import unittest

from shapely import STRtree, box

from height_audit import audit


class HeightEvidence(unittest.TestCase):
    def test_overlap_and_sources(self):
        targets = STRtree([box(i, 0, i+1, 1) for i in range(3)])
        zones = {'sample': (box(0, 0, 3, 1), targets, {7: 'levels'})}
        row = {'height': 8, 'num_floors': 2, 'sources': [
            {'property': '', 'dataset': 'OpenStreetMap', 'record_id': 'w7@4'},
            {'property': 'height', 'dataset': 'Other'}]}
        rows = [(box(0, 0, 2, 1), row), (box(0, 0, 1, 1), row), (box(4, 0, 5, 1), row)]
        counts = audit(rows, zones)['sample']
        self.assertEqual(counts['records'], 2)
        self.assertEqual(counts['targets_height'], 2)  # repeated overlap and boundary touch excluded
        self.assertEqual(counts['height:Other'], 2)
        self.assertEqual(counts['shared_levels_way'], 2)

    def test_missing_values(self):
        poly = box(0, 0, 1, 1)
        rows = [(poly, {'height': v, 'sources': []}) for v in (None, -1, 0, True, '3', float('inf'), float('nan'))]
        counts = audit(rows, {'sample': (poly, STRtree([poly]), {})})['sample']
        self.assertEqual(counts['targets_any'], 1)
        self.assertEqual(counts['targets_height'], 0)
        self.assertEqual(counts['null_height'], 1)


if __name__ == '__main__':
    unittest.main()
