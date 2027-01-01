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
   - `node tools/neighbourhood.cjs`: in Chrome, runtime widths must match the manifest, and fewer than 1% of kerb samples outside alignment leads may fall inside a solid building.
   - `node tools/gates.cjs`: every preset stays drivable.
5. **Review it.** Run `python3 tools/neighbourhood.py report <id> --out docs/review/...` for the width and frontage table. Then capture top-down and driver views: see `tools/neighbourhood.cjs --capture before|after --pack <old pack>`. Post the alignment leads and the route turns for owner review (#130, #150).

Browser checks need Chrome and playwright-core. Python needs Shapely 2 and NumPy.

## Neighbourhood 1: station side

The area covers 200 m cells x 13–15 and z −7 to −5: the Kacheguda station forecourt, Kachiguda Station Road and Kachiguda X Roads (DMart). Six of the eight presets use it: college, bus, clinic, return, mall and stationMarket. The OSM snapshot is dated 2026-12-31T08:36:07Z. [Evidence and tables](review/22-neighbourhood-1/).

- Before the rebuild, all 109 road records in the area had class-estimated widths; none had a tagged width.
- 28 minor ways now have fitted widths. Most residential lanes went from 5.4 m to 3.2–4.6 m, and four service lanes went from 4.2 m to 3.2 m. Station Road and the other main carriageways are unchanged.
- In Chrome, the share of fitted-lane kerb samples inside solid footprints fell from 506 to 18 of 4,682, away from alignment leads. On the 10 alignment-lead lanes it fell from 571 to 277.
- Alignment leads for review: ways 281764126, 398639714, 1188232568, 1188573453, 1188574611, 1188574612, 1300471174, 1322058917, 1448010932 and 1448010933.
- Building frontage lines 37% of public road length, measured as a mapped footprint within 3 m of the kerb. The remaining gaps are open plots, the station yard, or buildings missing from OSM. They aren't filled with invented buildings.

## What this doesn't establish

- Footprints are traced from imagery and can be offset. The fitted widths are estimates from mapped walls, not surveyed kerbs.
- Compound walls, drains and parked vehicles, which make real lanes narrower, aren't mapped.
- Heights, colours and entrances are unchanged. See `docs/height-audit.md` and `docs/facades.md`.
- None of this is field-checked, and a recognition test (#13) is still needed.
