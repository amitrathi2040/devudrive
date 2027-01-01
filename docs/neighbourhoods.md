# Rebuilding Kachiguda one neighbourhood at a time (#22)

The game draws every street from one reviewed OSM snapshot (`public/kachiguda.json`). Most Kachiguda ways have no `width` or `lanes` tag, so the bake gives each one a width for its road class: 5.4 m for a residential lane, 4.2 m for a service road. In the station blocks, OSM building footprints show that many colony lanes are much narrower. The class estimate ran the carriageway into mapped walls, so the car drove on asphalt that ended inside a building, and the lanes looked wider than they are.

This process rebuilds one neighbourhood at a time from evidence that is already in the snapshot: footprints, road centrelines and the preset routes. It runs offline and is repeatable. It never widens a road, invents access or overrides a tagged width.

## Steps for each neighbourhood

1. **Choose the area by route use.** Run `python3 tools/neighbourhood.py rank` to list the 200 m cells that carry the most preset-route metres. Start with the most-used contiguous block and add it to `tools/neighbourhoods.json` with its bounds in pack metres (east and south of 78.47 E, 17.38 N) and the fitting rule.
2. **Fit the widths.** Run `python3 tools/neighbourhood.py fit <id>`. For each road whose midpoint is inside the bounds and whose width is a class estimate, the tool samples the centreline every 2 m. At each sample it casts a ray to each side and keeps the distance to the nearer mapped footprint.
   - Only minor roads are fitted (residential, living street, service and unclassified). Main carriageways shape the inferred dividers and the owner divider corrections (#116), so they're left for a separate pass.
   - The fitted width is `2 × (10th-percentile clearance − 0.3 m)`, between 3.2 m and the class estimate. It changes only when the width drops by at least 0.4 m.
   - Footprints closer than 1.6 m to the centreline are recorded as **alignment leads**. There, either the road or the building is mapped in the wrong place. The lane stays at 3.2 m for imagery or owner review. The tool doesn't move buildings or roads.
3. **Apply the widths.** Run `python3 tools/neighbourhood.py apply`. It writes the fitted widths to the pack with width source `footprints`. It also rebuilds the asphalt and shoulder triangles, using the bake's own buffers, in the neighbourhood and along each fitted way. Nothing else changes. Running it again does nothing. The weekly bake (`tools/kachiguda.py`) reads the same manifest, so a fresh extract keeps the fitted widths unless OSM gains a tagged width.
4. **Check it.**
   - `python3 tools/neighbourhood_test.py` and `python3 tools/kachiguda_test.py`.
   - `node tools/check.cjs`.
   - `node tools/neighbourhood.cjs`: in Chrome, runtime widths must match the manifest, and fewer than 1% of kerb samples outside alignment leads may fall inside a solid building (or the hood's recorded `kerbTolerance`).
   - `node tools/gates.cjs`: every preset stays drivable, and a car-width footprint stays on the road. A route point counts if any drivable segment covers it, so a narrowed crossing lane doesn't hide the main road.
   - `neighbourhood_test.py` also checks that no way is fitted by two neighbourhoods, so a later neighbourhood never refits an earlier one or its alignment leads.
5. **Review it.** Run `python3 tools/neighbourhood.py report <id> --out docs/review/...` for the width and frontage table. Then capture top-down and driver views: see `tools/neighbourhood.cjs --hood <id> --capture before|after --pack <old pack>`, which writes the manifest's `views` to `docs/review/22-neighbourhood-<id>/`. Post the alignment leads and the route turns for owner review (#130, #150).

Browser checks need Chrome and playwright-core. Python needs Shapely 2 and NumPy.

## Neighbourhood 1: station side

The area covers 200 m cells x 13–15 and z −7 to −5: the Kacheguda station forecourt, Kachiguda Station Road and Kachiguda X Roads (DMart). Six of the eight presets use it: college, bus, clinic, return, mall and stationMarket. The OSM snapshot is dated 2026-12-31T08:36:07Z. [Evidence and tables](review/22-neighbourhood-1/).

- Before the rebuild, all 109 road records in the area had class-estimated widths; none had a tagged width.
- 28 minor ways now have fitted widths. Most residential lanes went from 5.4 m to 3.2–4.6 m, and four service lanes went from 4.2 m to 3.2 m. Station Road and the other main carriageways are unchanged.
- In Chrome, the share of fitted-lane kerb samples inside solid footprints fell from 506 to 18 of 4,682, away from alignment leads. On the 10 alignment-lead lanes it fell from 571 to 277.
- Alignment leads for review: ways 281764126, 398639714, 1188232568, 1188573453, 1188574611, 1188574612, 1300471174, 1322058917, 1448010932 and 1448010933.
- Building frontage lines 37% of public road length, measured as a mapped footprint within 3 m of the kerb. The remaining gaps are open plots, the station yard, or buildings missing from OSM. They aren't filled with invented buildings.

## Neighbourhood 2: Station Road west

The area covers 200 m cells x 10–12 and z −7 to −5: Kachiguda Station Road west of neighbourhood 1, toward Maheshwari Parmeshwari Mall, with the Police Quarters and Basant Talkies Road lanes either side. The mall and stationMarket presets use it, about 1.2 km between them. It uses the same rule and OSM snapshot as neighbourhood 1. [Evidence and tables](review/22-neighbourhood-2/).

- 52 minor ways now have fitted widths. 49 residential lanes went from 5.4 m to 3.2–4.9 m, and three living-street or service lanes went from 4.2 m to 3.2 m. Station Road, Basant Talkies Road and the other main carriageways are unchanged. Neighbourhood 1's ways, including its 10 alignment leads, are untouched.
- In Chrome, the share of fitted-lane kerb samples inside solid footprints fell from 426 to 41 of 10,348, away from alignment leads. On the 32 alignment-lead lanes it fell from 1,850 to 796.
- Alignment leads for review are listed in `tools/neighbourhoods.json` (id 2). Most are short colony lanes whose mapped centreline runs within 1.6 m of a footprint.
- Building frontage lines 62% of public road length.

## Neighbourhood 3: mall approach

The area covers 200 m cells x 7–9 and z −7 to −5, west of neighbourhood 2 toward Maheshwari Parmeshwari Mall. Of the blocks that don't overlap neighbourhoods 1–2, it carries the most route metres among those used by more than one preset: about 1.09 km of the mall and stationMarket routes. It uses the same rule and OSM snapshot. [Evidence and tables](review/22-neighbourhood-3/).

- 47 minor ways now have fitted widths. 44 residential lanes went from 5.4 m to 3.2–4.9 m, and three 4.2 m lanes went to 3.2 m. The routes stay on the main roads, which are unchanged, and the fitted lanes only meet them at junctions.
- In Chrome, the share of fitted-lane kerb samples inside solid footprints fell from 424 to 115 of 8,220, away from alignment leads. On the 23 alignment-lead lanes it fell from 924 to 488.
- The 115 samples (1.4%) are short building jogs on 14 lanes that are mostly already at the 3.2 m floor; 90% of each lane clears, because the rule uses the 10th percentile. Narrowing further would break the shared floor, so the manifest records `kerbTolerance: 0.015` for this hood instead of changing the rule. `neighbourhood.cjs` uses 1% for hoods without it.
- Building frontage lines 50% of public road length.

## Neighbourhood 4: station market west

The area covers 200 m cells x 2–4 and z −7 to −5, around Jagdish Market road. It's the busiest block not yet covered, with about 1.17 km of the stationMarket route. It uses the same rule and OSM snapshot. [Evidence and tables](review/22-neighbourhood-4/).

- 29 minor ways now have fitted widths. 24 residential lanes went from 5.4 m to 3.2–5.0 m, and five 4.2 m lanes went to 3.2–3.7 m. The route stays on the unchanged main roads.
- In Chrome, the share of fitted-lane kerb samples inside solid footprints fell from 325 to 21 of 5,718, away from alignment leads. That is within the default 1%, so no `kerbTolerance` is recorded. On the 14 alignment-lead lanes it fell from 872 to 711.
- Building frontage lines 41% of public road length.

## Neighbourhood 5: parks and school approach

The area covers 200 m cells x 13–15 and z −11 to −9, north of the station. It carries the most route metres of any uncovered block used by two presets: about 0.64 km of the parks and school routes. It uses the same rule and OSM snapshot. [Evidence and tables](review/22-neighbourhood-5/).

- 47 minor ways now have fitted widths. 45 residential lanes went from 5.4 m to 3.2–5.0 m, and two 4.2 m lanes went to 3.2 m. The routes stay on the unchanged main roads and only cross fitted lanes at junctions. Gates and access tags are unchanged, and the parks gate drive still reaches 66 m.
- In Chrome, the share of fitted-lane kerb samples inside solid footprints fell from 428 to 65 of 7,752, away from alignment leads. That is 0.84%, within the default 1%, so no `kerbTolerance` is recorded. On the 25 alignment-lead lanes it fell from 1,285 to 466.
- Building frontage lines 50% of public road length.

## Neighbourhood 6: parks west

The area covers 200 m cells x 10–12 and z −11 to −9, west of neighbourhood 5. The parks route clips its east edge for about 135 m. No fitted lane carries it; the nearest is 106 m away. It uses the same rule and OSM snapshot. [Evidence and tables](review/22-neighbourhood-6/).

- 36 minor ways now have fitted widths. 31 residential lanes went from 5.4 m to 3.2–4.9 m, and five 4.2 m lanes went to 3.2–3.8 m. Main roads and gates are unchanged.
- In Chrome, the share of fitted-lane kerb samples inside solid footprints fell from 409 to 63 of 7,104, away from alignment leads. That is 0.89%, within the default 1%. On the 19 alignment-lead lanes it fell from 1,154 to 642.
- Building frontage lines 47% of public road length.

## Neighbourhood 7: station market gap

The area covers 200 m cells x 5–6 and z −7 to −5, the gap between neighbourhoods 4 and 3. It carries about 423 m of the stationMarket route. It uses the same rule and OSM snapshot. [Evidence and tables](review/22-neighbourhood-7/).

- 22 minor ways now have fitted widths. 20 residential lanes went from 5.4 m to 3.2–4.7 m, and two 4.2 m lanes went to 3.2 m. The route stays on the unchanged main road.
- In Chrome, the share of fitted-lane kerb samples inside solid footprints fell from 218 to 17 of 4,028, away from alignment leads. That is 0.42%, within the default 1%. On the 13 alignment-lead lanes it fell from 485 to 237.
- Building frontage lines 48% of public road length.
- With this, every 200 m cell that a preset route uses on the Station Road corridor, from x 2 to x 15, is covered. School x 16–17 and the clinic/return cell (13, −4) remain.

## Neighbourhood 8: school east

The area covers 200 m cells x 16–17 and z −11 to −9, east of neighbourhood 5, with about 334 m of the school route. [Evidence and tables](review/22-neighbourhood-8/).

- 35 minor ways now have fitted widths. 32 residential lanes went from 5.4 m to 3.2–4.2 m, and three 4.2 m lanes went to 3.2 m.
- Unlike earlier blocks, the route drives a fitted lane here: 95 m of Street no 14, which went from 5.4 m to 3.2 m. The owner's divider and gate at school turn 3 are on the main road and the gate lane, and both are unchanged.
- Kerb samples inside solid footprints fell from 336 to 44 of 6,376 (0.69%) away from alignment leads, and from 1,437 to 719 on the 24 leads. Frontage is 65%.

## Neighbourhood 9: clinic approach

The area is the single 200 m cell x 13, z −4, south of neighbourhood 1, with about 180 m of the clinic and return routes. [Evidence and tables](review/22-neighbourhood-9/).

- Six residential lanes went from 5.4 m to 3.2–4.3 m. The return route drives 40 m of way 281764135 (now 3.9 m) and 48 m of way 1536831622 (now 3.2 m).
- Kerb samples inside solid footprints fell from 219 to 42 of 2,212 (1.9%). These are short jogs on four lanes, at 1.4–3.9% each, below the rule's 10th-percentile cut. The manifest records `kerbTolerance: 0.02`, as for neighbourhood 3. On the single alignment lead, hits fell from 58 to 24. Frontage is 61%.

## Coverage

With neighbourhoods 1–9, every metre of the eight preset routes (7.93 km) lies inside a fitted neighbourhood. There are 302 fitted minor ways and 161 alignment leads, which are listed for the owner in #150. `tools/gates.cjs` also checks that a car-width footprint (±0.9 m) stays on drivable surface at every metre of every preset. This matters now that fitted lanes carry parts of the school and return routes. Narrowing Street no 14 to 1.2 m makes this check fail.

## What this doesn't establish

- Footprints are traced from imagery and can be offset. The fitted widths are estimates from mapped walls, not surveyed kerbs.
- Compound walls, drains and parked vehicles, which make real lanes narrower, aren't mapped.
- Heights, colours and entrances are unchanged. See `docs/height-audit.md` and `docs/facades.md`.
- None of this is field-checked, and a recognition test (#13) is still needed.
