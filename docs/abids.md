# Abids and Kachiguda local extract

© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0. Overpass snapshot `2026-12-31T08:36:07Z`. The play rectangle `[78.465, 17.376, 78.509, 17.403]` (west, south, east, north) spans about 4.67 × 3.00 km. It includes the previous corridor and surrounding blocks without gaps between fetches.

* [Ward 80 Kachiguda](https://www.openstreetmap.org/relation/7866628) defines the reporting polygon. Its OSM bounds are `[78.4883237, 17.3809047, 78.503792, 17.3988041]`. The rectangle leaves about 470 m north, 545 m south and 553 m east, plus the western connection to Abids.
* [Abids](https://www.openstreetmap.org/node/2261561636) and [Kacheguda](https://www.openstreetmap.org/node/2460493707) are suburb points. The western edge leaves about 1.29 km west of the Abids point and extends beyond the western extreme of [Ward 78 Gunfoundry](https://www.openstreetmap.org/relation/7854080). The southern edge extends past the southern extremes of Gunfoundry and [Ward 77 Jambagh](https://www.openstreetmap.org/relation/7865919). These are planning references, not official suburb limits. Coverage of those wards is partial.

| Extract records | `0ffdb7d` | Expanded |
|---|---:|---:|
| Roads (clipped pieces) | 1,893 | 3,465 |
| Building ways | 11,812 | 20,803 |
| Places | 303 | 546 |
| Paths | 26 | 83 |
| Gates | 245 | 402 |
| Asphalt triangles | 21,940 | 39,881 |

Ward geometry, 200 m cells and totals match the base: 2,707 buildings (29 named, 1 height, 0 colour, 29 uses), 49 places and 421 road records (2 tagged widths). These figures describe only Ward 80. Unknown features, relation-only buildings and ways crossing the perimeter without a node inside can be missing. Whole footprints can protrude beyond the clip. Road widths fall back to lanes × 3.15 m or class estimates; shoulders are inferred. Levels imply 3.2 m each. Neither complete street coverage nor visual recognition has been established.

## Rebuild and review

Run `python3 tools/kachiguda.py` with Shapely 2.1+ and then `node tools/check.cjs`. Each refresh takes a fresh ward timestamp for all 5 × 3 sequential Overpass tiles, retries transient failures and sorts unique (type, ID) pairs before clipping roads and joining surfaces once. Refreshes can reflect OSM edits. The reviewed JSON is 8,430,352 bytes (#17 added permission and layer tags to the same `2026-12-31T08:36:07Z` geometry). Generate the matching maps with Pillow: `python3 docs/review/abids/render.py 0ffdb7d /path/to/font.ttf` (Arial used here).

Suggested spawn: [Abids Road way 314216874](https://www.openstreetmap.org/way/314216874), midpoint of packed points `[6554,-12395]` → `[6642,-11346]`. In map metres `(x,z) = (659.8,-1187.05)`, longitude/latitude `(78.476217926,17.390675390)`, heading `atan2(88,-1049) = 3.057899197` radians clockwise from north. The midpoint lies on baked asphalt, 10.29 m from the nearest imported footprint, aligned with the mapped one-way direction. Width is estimated; traffic and in-game clearance need a ride check.
