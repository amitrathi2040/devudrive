"""Offline synthetic Parquet and HTTP checks for the Overture audit."""
import io
import unittest
from unittest.mock import patch

import pyarrow as pa
import pyarrow.parquet as pq
from shapely import LineString

import overture as o


class Audit(unittest.TestCase):
    def test_scan(self):
        def row(i, points, name='Test', subtype='road'):
            line = LineString(points)
            return dict(id=str(i), bbox=dict(zip(('xmin', 'ymin', 'xmax', 'ymax'), line.bounds)),
                        geometry=line.wkb, names=dict(primary=name), subtype=subtype,
                        sources=[dict(dataset='OpenStreetMap', property='', record_id='w5@2'),
                                 dict(dataset='OpenStreetMap', property='/routes', record_id='w6@3')],
                        level_rules=[dict(value=1, between=[0., .5])], **{'class': 'service'})

        outside = [(4, 3), (4, 4)]
        crossing = [(-1, .5), (2, .5)]
        rows = [row(i, outside) for i in range(4)] + [
            row(4, crossing, '  పరీక్ష  '), row(5, crossing, '  '),
            row(6, crossing, subtype='rail'), row(7, [(-1, .1), (.1, -1)])]
        stream = io.BytesIO()
        pq.write_table(pa.Table.from_pylist(rows), stream, row_group_size=4)
        stats = o.Counter()
        with patch.object(o.Download, 'get', side_effect=lambda url, a, b, size: stream.getvalue()[a:b]):
            file = o.RemoteFile(o.Download(), 'fixture', stream.tell())
            [record] = o.scan(file, [0, 0, 1, 1], stats)
        self.assertEqual(stats, dict(groups=2, groups_read=1, roads=2))
        f = o.feature(*record, o.RELEASE, 'https://example.org/fixture')
        p = f['properties']
        self.assertEqual(p['name'], 'పరీక్ష')
        self.assertEqual(f['geometry']['type'], 'LineString')
        self.assertEqual(list(f['geometry']['coordinates']), crossing)
        self.assertIsNone(p['layer'])
        self.assertEqual(list(o.way_ids(p)), [5])
        result = o.overlap([f], [[5, [], ''], [5, [], ''], [6, [], '']])
        self.assertEqual(result['shared_unnamed_ways'], 1)

    @patch('overture.requests.get')
    def test_refuse_full_object_and_over_budget(self, get):
        download = o.Download(8)
        response = get.return_value.__enter__.return_value
        response.status_code = 200
        with self.assertRaises(IOError):
            download.get('fixture', 2, 10, 10)
        response.raw.read.assert_not_called()
        with self.assertRaises(ValueError):
            download.get('fixture', 0, 1, 10)
        get.assert_called_once()


if __name__ == '__main__':
    unittest.main()
