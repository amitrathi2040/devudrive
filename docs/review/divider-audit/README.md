# Kachiguda divider and one-way audit (#137)

The 2026-12-31 08:36 UTC baked OpenStreetMap extract contains **214 historical inferred way pairs** (189 opposed, 25 same-direction), including six pairs already excluded by the owner's DMart correction in #116. This covers the entire buffered Abids–Kachiguda extract; 29 of the 174 review sites contain samples inside Ward 80. A sample is a rendered median block candidate, not a surveyed location or a measure of road length.

- [Pair inventory](inventory.csv): every historical pair, OSM way IDs, current `oneway` tags, baked relative direction, owner exclusions and review sites. Use `https://www.openstreetmap.org/way/<ID>` to inspect either way.
- [Owner markup CSV](sites.csv): one row per 180 m review tile, with a worksheet number and blank fields for feedback. Sheet coordinates identify the camera target; CSV coordinates identify the tile centre.
- The parent #125 already applies the DMart correction. Against that parent, the revised rule keeps 21,803 of 26,245 samples and adds none. The removed samples include public side-street gaps and pairs rejected because the closest candidate is same-direction, on a different level, part of the same way, or restricted. No road directions, access tags or baked map data changed.

## Evidence and limits

Current OSM way metadata from 2027-01-01 IST has **no explicit divider, dual-carriageway, separation or median tag** on the 287 candidate ways. A separate OSM map API scan across the same extent checked mapped traffic islands and physical barrier ways (`kerb`, `wall`, `fence`, `guard_rail`, `jersey_barrier`, `concrete_barrier`). No candidate matched at least three distinct inferred samples within 1.6 m and roughly parallel to the median. No inferred pair therefore has positive physical-divider evidence by these checks. The OSM one-way tags, pair geometry and road names describe carriageways, not physical barriers or legal turn permissions. The check can miss short, off-centre or unmapped barriers; retained pieces are still estimates, not confirmations.

The sheets place the parent rule on the left and the new rule on the right, with matched top-down and driver-height renders at a representative sample. Yellow marks the simulated median, arrows show baked one-way direction, and purple marks restricted ways. The circle shows the camera target. Building details are illustrative; the driver images are game renders without traffic or HUD. Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0. No field photos or private locations were used.

| Sheets | Sheets | Sheets |
|---|---|---|
| [01: S001–S008](sheet-01.jpg) | [09: S065–S072](sheet-09.jpg) | [17: S129–S136](sheet-17.jpg) |
| [02: S009–S016](sheet-02.jpg) | [10: S073–S080](sheet-10.jpg) | [18: S137–S144](sheet-18.jpg) |
| [03: S017–S024](sheet-03.jpg) | [11: S081–S088](sheet-11.jpg) | [19: S145–S152](sheet-19.jpg) |
| [04: S025–S032](sheet-04.jpg) | [12: S089–S096](sheet-12.jpg) | [20: S153–S160](sheet-20.jpg) |
| [05: S033–S040](sheet-05.jpg) | [13: S097–S104](sheet-13.jpg) | [21: S161–S168](sheet-21.jpg) |
| [06: S041–S048](sheet-06.jpg) | [14: S105–S112](sheet-14.jpg) | [22: S169–S174](sheet-22.jpg) |
| [07: S049–S056](sheet-07.jpg) | [15: S113–S120](sheet-15.jpg) | |
| [08: S057–S064](sheet-08.jpg) | [16: S121–S128](sheet-16.jpg) | |

## Owner checklist

1. Start with rows marked **Includes Ward 80 samples**. Mark `OK` or `Wrong` per site; note which way or opening if a tile shows multiple ones.
2. For a correction, record whether there is a physical divider or an opening, which turn is legal, and which direction each way actually permits. Use a public landmark, road ID or sheet target rather than a private address or photo.
3. Keep private access and uncertain/legal-only movements separate from physical openings; a gap in the game is not a turn instruction. Each confirmed correction should become a tested override.

## Checks and regeneration

`node tools/dividers.cjs` runs in Chrome with `playwright-core`, with AI traffic and pedestrians removed so no other road user can stop or free the test car. It checks:
- DMart: the owner correction and the #137 side-street opening are drivable, and a mid-block crossing of the restored median is stopped by divider contact.
- Golnaka Road, where the median lies 1.65 m inside the drivable width: a crossing is stopped, and a control run with median collision disabled goes through.
- Driving along a divided carriageway isn't obstructed, and all 8 preset route lines stay clear of median pieces.
- The owner override on guided rides, public far-carriageway clearance, unaffected approaches, and grade, direction and access guards.

Medians block crossings in every mode (#246). Before, they blocked only as off-road props, so a car that stayed within the road width could drive through them. `node tools/check.cjs` checks game syntax and extract integrity.

`node tools/divider-audit.cjs dbf1d8ad4cacc4c8ca4aa2b7e0a1e4630ad00f2a OSM_WAYS_JSON BARRIER_TILE_DIRECTORY --capture` regenerates the index and sheets. Use the OSM [multi-way API](https://wiki.openstreetmap.org/wiki/API_v0.6#Multi_fetch:_GET_/api/0.6/[nodes%7Cways%7Crelations]?#parameters) response for the candidate IDs. The tile directory contains 40 JSON arrays of OSM way and member-node elements, retrieved via `api/0.6/map.json` over `78.465,17.376,78.509,17.403` in 0.006-degree steps, then filtered for barrier or traffic-island ways and their nodes. Omit `--capture` for CSV-only output. Live metadata can change; the committed CSVs and renders record the audit at review time.
