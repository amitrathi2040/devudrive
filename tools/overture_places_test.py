"""Offline, synthetic area and provenance fixtures; no remote requests."""
import io
import json
import struct
import unittest
from copy import deepcopy

import pyarrow as pa
import pyarrow.parquet as pq

import overture_places as op

PACK = dict(origin=[0, 0], east=100000, bounds=[-.001, -.001, .009, .001])
BRAND = 'Sample Pizza'


def point(i, x, **changes):
    row = dict(id=f'00000000-0000-0000-0000-{i:012d}', pos=[x, 0],
               names={'primary': BRAND}, brand={'names': {'primary': BRAND}},
               confidence=.96, operating_status='open', basic_category='restaurant',
               taxonomy={'primary': 'pizza_restaurant'}, sources=[
                   dict(property=field, dataset='PinMeTo', license=op.LICENSE, update_time='2026-12-01')
                   for field in ('', '/properties/operating_status')])
    return dict(row, **changes)


class Places(unittest.TestCase):
    def setUp(self):
        self.points = [point(1, 0), point(2, .003)]

    def test_wkb_and_bounds(self):
        rows = []
        for i, x in enumerate([-.002, -.001, .009, .0090001, .02]):
            row = point(i, x)
            del row['pos']
            row['geometry'] = struct.pack('<BIdd', 1, 1, x, 0)
            row['bbox'] = dict(xmin=x-.00001, xmax=x+.00001, ymin=0., ymax=0.)
            rows.append(row)
        file = io.BytesIO()
        pq.write_table(pa.Table.from_pylist(rows), file, row_group_size=2, use_compliant_nested_type=True)
        self.assertEqual([r['pos'] for r in op.scan(file, PACK['bounds'])], [[-.001, 0], [.009, 0]])

    def test_exclusions_and_source_chain(self):
        for change in [dict(operating_status=status) for status in (None, 'closed', 'temporarily_closed')] + [
                dict(confidence=.949), dict(confidence=float('nan')), dict(basic_category='housing'),
                dict(taxonomy={'primary': 'clinic'}), dict(id='invalid'), dict(sources=[]),
                dict(names={'primary': BRAND+' - Private Campus'}), dict(pos=[.01, 0])]:
            rows = self.points + [point(3, .006, **change)]
            self.assertEqual(len(op.audit(rows, PACK, [], op.RELEASE)[1]), 2)
        for field, value in [('update_time', '2025-12-10'), ('update_time', '2027-01-01'),
                             ('license', 'unknown'), ('dataset', 'unknown'), ('property', '/extra')]:
            bad = point(3, .006)
            bad['sources'][1][field] = value
            self.assertIsNone(op.provenance(bad, op.RELEASE))

    def test_privacy_and_dedup(self):
        row = point(3, .006, names={'primary': BRAND+' | branch suffix'}, brand=None)
        self.assertFalse(op.audit([row, self.points[0]], PACK, [], op.RELEASE)[1])
        entries = [('other', 'sample', [0, 0])]
        rows = [*self.points, row, point(4, .0061, confidence=.95)]
        cells, added = op.audit(rows, PACK, entries, op.RELEASE)
        self.assertEqual([r['pos'] for r in added], [[.003, 0], [.006, 0]])
        self.assertEqual(sum(c['duplicate'] for c in cells.values()), 2)
        self.assertEqual(sum(c['unmatched_high'] for c in cells.values()), 3)
        self.assertEqual(cells[3, 0]['added'], 1)
        self.assertEqual((cells, added), op.audit(reversed(rows), PACK, entries, op.RELEASE))
        self.assertNotIn('suffix', json.dumps(added))
        self.assertNotIn(BRAND, op.report(cells))
        self.assertEqual(op.render('const overturePlaces=[];', added),
                         op.render(op.render('const overturePlaces=[];', added), added))

    def test_missing_or_mixed_license(self):
        sources = deepcopy(self.points[0]['sources'])
        self.assertIsNone(op.provenance({'sources': sources[:1]}, op.RELEASE))
        sources.append(dict(sources[0], license='unknown', property='/properties/confidence'))
        self.assertIsNone(op.provenance({'sources': sources}, op.RELEASE))


if __name__ == '__main__':
    unittest.main()
