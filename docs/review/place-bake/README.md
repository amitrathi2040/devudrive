# Named places at 2026-12-31T08:36:07Z

Source: [© OpenStreetMap contributors, ODbL 1.0](https://www.openstreetmap.org/copyright), via Overpass historical query. Reproduce from the repo root with Python 3.11, Shapely 2.1.2 and network access:

```sh
git show f19479b9f4531f26365e4e6100fc3d53cba1e587:public/kachiguda.json > before.json
python tools/place_coverage.py --pack before.json --csv cells.csv --output after.json
cmp cells.csv docs/review/place-bake/cells.csv
cmp after.json public/kachiguda.json
python tools/place_coverage.py
```

The last command audits the current pack (zero further additions here). The optional output appends places and updates Ward point counts using the stored boundary. It avoids remeshing or updating gates. The regular `tools/kachiguda.py` bake runs the same supplement at the boundary response timestamp before enrichment.

![Source comparison and spatial gaps](coverage.png)

Of 1,425 named source records, 470 are packed road ways (all names match) and 27 are linear rail/water features. The table compares the remaining 928 by OSM type, ID and preferred name (English, default, Telugu). **Use either** the geometry split (node, building way, other way shown as `way`, multipolygon relation) **or** the thematic split. `Hindu worship` uses religion and amenity tags, not a guess from spelling. Retail includes shops and retail buildings/landuse. Residential includes apartment buildings, residential buildings and residential landuse. Of 151 named building ways, 150 have a main label and one has only `name:te` in metadata. Search clients should also inspect building names, not just points.

The 153 additions are 101 nodes, 49 closed ways and three multipolygons. Examples include Fever Hospital and Kachiguda Govt. Junior College. Area pins are interior points, not access, building associations or entrances. `places[][5].id` remains numeric for nodes; areas use `way/ID` or `relation/ID`. `business:false` prevents occupant assignment. Four same-name compatible contained pins suppress redundant areas. Similar nearby names alone cannot establish identity. The 93 excluded records include track stops, ambiguous names, out-of-bounds anchors and unclassified blocks. These are not 93 verified missing destinations. Only public categories, complex-style residential labels and explicit junction suffixes on otherwise unclassified name nodes were admitted. No address, contact or operator tags are copied.

[`cells.csv`](cells.csv) covers the full extract, not just Ward 80. East/south indices are floored 200 m offsets from the pack origin. Whole OSM ways intersecting the query can have representative points outside the box; outside anchors are not added. Footprints use packed representative points, lanes use line midpoints, source features use source points or interior points. `source = packed + added + duplicate + excluded`. Lane counts include unrestricted residential, living street, service, unclassified and road records; they are not unique streets or verified access. Amber means lane midpoints but zero represented named places, not zero roads.

Within 300 m of the Chappal Bazaar node (cell `11,-6`), 55 of 58 intersecting ordinary lane records lack names. Ten named features were represented; [Lingampally X Roads](https://www.openstreetmap.org/node/3164426478) and [Kachiguda X Roads](https://www.openstreetmap.org/node/3164426479) add two public labels, not traffic controls. One unclassified pin remains excluded. Nearby `11,-5` and `12,-5` have 21 lane midpoints combined, all unnamed and no named place anchors. Field recognition and independent confirmation of missing names remain open.
