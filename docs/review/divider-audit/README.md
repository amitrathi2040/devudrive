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

## Metro carriageway cross-sections (#226)

**Diagnosis, not a road-width correction.** The checked-in pack's OSM snapshot is 2026-12-31 08:36:07 UTC, © OpenStreetMap contributors, ODbL 1.0; `public/kachiguda.json` SHA-256 `0de6660430b12d57a1b0fb850ef049e4ec566ab2cc9bb40135909e537fcd0bee`. [Way 1318600447](https://www.openstreetmap.org/way/1318600447) and [way 312540040](https://www.openstreetmap.org/way/312540040) are opposite one-way secondary roads with `lanes=2` in this extract. The bake assigns **6.3 m each** from `2 × 3.15 m`, not a measured width. Where sidewalks are not tagged `no`, it buffers each way by another 1.22 m and subtracts the union of asphalt; this produces the baked `edges` triangles, not a surveyed shoulder. Asphalt is the union of all buffered roads and can include intersecting roads. Triangulation, simplification and 0.1 m coordinate packing also affect the measured intervals. The renderer projects these triangles and draws edges slightly above asphalt; no adjustment to widths or the pack is proposed here.

Run `node tools/metro-width-audit.cjs --self-test` and `node tools/metro-width-audit.cjs` from the repository root. An optional first argument supplies another pack. The script samples 25%, 50%, and 75% of the length of way 1318600447, intersects the normal with the opposite way, surface triangles and building footprints, and prints all intersections within ±60 m. Positions are latitude, longitude. Its signed `t` axis is positive to the right of a driver following 1318600447 and approximately to the left of a driver following 312540040. It reports intervals in metres from the first centreline; they are cross-section measurements **of the baked map**, not physical measurements. The two road lines are not exactly parallel. The analysis assumes one opposite-way crossing and fails rather than silently selecting one if that changes.

| Sample (lat, lon) | Centre separation | Asphalt containing 1318600447 | Asphalt containing 312540040 | Relevant baked edges intervals | Outer footprint clearance, negative / positive |
|---|---:|---|---|---|---|
| 25% (17.391170, 78.489106) | 6.66 m | −3.19 to 3.09 (6.29 m) | 3.45 to 9.83 (6.38 m) | −4.41 to −3.19; 3.09 to 3.45; 9.83 to 11.05 | 1.03 / 6.53 m |
| 50% (17.391506, 78.489190) | 5.90 m | −3.18 to 9.06 (12.24 m, shared) | −3.18 to 9.06 (same shared interval) | −4.40 to −3.18; 9.06 to 10.29 | −1.08 / 32.42 m |
| 75% (17.391846, 78.489254) | 6.81 m | −3.19 to 3.17 (6.35 m) | 3.66 to 9.94 (6.28 m) | −4.41 to −3.19; 3.17 to 3.66; 9.94 to 11.16 | 7.11 / 7.66 m |

At 25% and 75% the central `edges` strip is 0.36 m and 0.49 m respectively. At 50% the asphalt union overlaps and has no central `edges` interval. The 12.24 m shared surface is **not** a per-carriageway width. At 50% the negative clearance indicates [mapped building 417235157](https://www.openstreetmap.org/way/417235157) intersects the baked asphalt by 1.08 m along this section; it does not prove a real building intrudes into the road. Clearances are to the nearest mapped footprint along the same cross-section, relative to the outside of asphalt containing the two centreline points; negative denotes overlap, not a signed survey. They are not nearest distances in the full plane and may cross other mapped roads or unpaved space. Missing, stale, or inaccurately mapped footprints and building rendering substitutions limit the comparison.

The earlier [sheet 13](sheet-13.jpg), sites S097–S098, provides matched parent/candidate driver-height **game** views nearby; it is not a real-world reference or a matched view at the three sampled sections, and does not show both directions. The [Metro review](../transit/README.md#pillar-identifiers-208) documents that supports are estimated and unnumbered, not surveyed positions. A model column or inferred median is not evidence of physical centre separation or clearance.

The [2015 HMRL announcement](https://hmrl.co.in/wp-content/uploads/2023/04/Media-Release-Dec-25-2015.pdf), as indexed in public search, describes proposed widening on named Badi Chowdi and Sultan Bazaar stretches, not measured carriageway widths on these way segments; the original document and current OSM API could not be opened in this environment. No reliable location-matched physical dimensions or licensed real driver views were verified. Actual pavement, shoulders, median/column locations and current building setbacks remain unknown; obtain a dated public survey or appropriately licensed, location-matched imagery before changing geometry. Existing game views and these computations cannot establish real-world accuracy.
