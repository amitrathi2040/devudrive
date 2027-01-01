import datetime as dt
import json
import unittest
from unittest.mock import patch

import commons


DAY = dt.date(2020, 1, 20)
STATION = dict(pageid=86344724, title='File:Kacheguda railway station facade.jpg',
               lat=17.38936, lon=78.498936)


def record(date='2020-01-20', license='CC BY-SA 4.0', url='https://creativecommons.org/licenses/by-sa/4.0/'):
    fields = dict(DateTimeOriginal=date, LicenseShortName=license, LicenseUrl=url)
    return dict(STATION, imageinfo=[dict(mime='image/jpeg', sha1='changed',
                                        extmetadata={k: {'value': v} for k, v in fields.items()})])


class CommonsTest(unittest.TestCase):
    pack = json.loads(commons.PACK.read_text())

    def test_filters(self):
        for page in (record('2020-01-19'), record('2020-01-21'), record('2020'),
                     record('2020-02-31'), record(license='CC BY-NC 4.0'),
                     record(url='https://creativecommons.org/licenses/by/4.0/'), {}):
            self.assertIsNone(commons.eligible(page, DAY, DAY))
        cc0 = record('20 January 2020 (according to <a>Exif</a> data)', 'CC0',
                     'http://creativecommons.org/publicdomain/zero/1.0/deed.en')
        self.assertEqual(commons.eligible(cc0, DAY, DAY), ('2020-01-20', 'CC0'))

    def test_reject_nearby_subjects_and_distant_namesakes(self):
        targets = commons.landmarks(self.pack)
        for title in ('In front of Kacheguda Station', 'Person at Kacheguda railway station',
                      'Kacheguda railway station road house', 'Kacheguda'):
            self.assertIsNone(commons.match(dict(STATION, title=f'File:{title}.jpg'), self.pack, targets))
        self.assertIsNone(commons.match(dict(STATION, lon=78.47), self.pack, targets))

    def test_new_public_target_without_a_curated_rule(self):
        pack = dict(origin=[STATION['lon'], STATION['lat']], east=106112, buildings=[], places=[
            [0, 0, 'Sample Park', 'నగర ఉద్యానవనం', 'park', {'id': 1}],
            [0, 0, 'Sample Residence', '', 'residential', {'id': 2}]])
        targets = commons.landmarks(pack, expand=True)
        self.assertEqual(list(targets), ['node/1'])
        aliases = {'node/1': {'sample park', 'నగర ఉద్యానవనం'}}
        row = dict(STATION, title='File:నగర ఉద్యానవనం.jpg')
        self.assertEqual(commons.match(row, pack, targets, aliases)[0], 'node/1')
        self.assertIsNone(commons.match(dict(row, lon=row['lon']+.002), pack, targets, aliases))
        targets['node/3'] = targets['node/1']
        aliases['node/3'] = aliases['node/1']
        self.assertIsNone(commons.match(row, pack, targets, aliases))

    @patch.object(commons, 'LIMIT', 2)
    def test_silent_cap_continuation_and_changed_file(self):
        boxes = set()

        def query(**params):
            if 'gsbbox' in params:
                boxes.add(params['gsbbox'])
                rows = [STATION, dict(STATION, lon=0)] if len(boxes) == 1 else [STATION]
                return {'query': {'geosearch': rows}}
            self.assertEqual(params['pageids'], '86344724')
            if 'continue' not in params:
                return {'query': {'pages': {}}, 'continue': {'continue': '-||', 'token': 'next'}}
            self.assertEqual(params['token'], 'next')
            return {'query': {'pages': {'86344724': record()}}}

        result = commons.audit(self.pack, DAY, DAY, query)
        self.assertEqual(len(boxes), 5)
        self.assertEqual(result['files'], 1)
        self.assertEqual(result['candidates'][0]['view'], 'unverified')
        self.assertEqual(result['candidates'][0]['osm'], 'node/307023348')


if __name__ == '__main__':
    unittest.main()
