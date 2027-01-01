# One ordinary 98 m lane: acquisition and camera-pose plan (#172)

[#172](https://github.com/amitrathi2040/devudrive/issues/172) · [provider coverage #164](../../provider-coverage.md) · [open sources #166](https://github.com/amitrathi2040/devudrive/issues/166) · [recognition pilot](../street-pilot/README.md)

**Status (2027-01-01): plan only.** No dated, independent imagery has been cleared for alignment or derivative work, so no real view is aligned here. This directory contains no photographs, provider pixels or game renders. It holds a map-only pose diagram, a ledger in which every real-view field is empty, and the capture brief. No mismatch has been identified and no frontage is corrected.

![Map-only diagram: five stations on way 28110959, 100–198 m, with the way 281764070 junction and pilot views 15/16](pose-grid.png)

## Which lane

**The issue's first candidate, [way 281764070](https://www.openstreetmap.org/way/281764070) (way A, 98 m), can't be supported.** On 2027-01-01, #207 found official Google Street View at its two ends only. The 25–75 m interior has only third-party 2022 photo spheres, whose rights aren't Google's to grant, and Apple Look Around doesn't highlight it.

**The comparable lane is [way 28110959](https://www.openstreetmap.org/way/28110959) (way B), 100–198 m from its west end in stored node order.** It is the same kind of road: unnamed, two-way, residential, 5.4 m wide in the pack, with no restriction.

Two 98 m sections of B were drafted. Both have official Google Street View from **Apr 2026** at every 25 m query point, 0–4 m from the way. **This section was kept because it has more verified coverage and existing evidence:**

- **Apple Look Around:** #207 opened views at B 100 m and at the A/B junction (B 133.24 m), and both are inside this section. Neither is inside 0–98 m.
- **Google distances:** the pano-to-way distance is 0–2 m here and up to 4 m at B 0.
- **Pilot views:** [pilot views 15/16](../street-pilot/README.md) are at B 153.2 m, 53.2 m into this section. Pilot views 17/18 are on way A, 49.2 m from the junction. An earlier draft (97db07e) said 0–98 m contained views 15/16; it does not.
- **Alignment landmark:** the way A junction, 33.24 m into the section, gives both directions a common reference without choosing a landmark frontage.

The 0–98 m grid has been dropped. [`tools/lane-alignment.cjs`](../../../tools/lane-alignment.cjs) re-derives these checks from [`provider-coverage.md`](../../provider-coverage.md), the pilot [`key.json`](../street-pilot/key.json) and the pack. Coverage in a viewer establishes that capture is possible, not that the images may be reused.

## Pose grid

There are five stations at B 100, 125, 150, 175 and 198 m, spaced 25, 25, 25 and 23 m apart. Each station has a forward view, facing increasing node order, and a reverse view. That gives ten poses. P0− and P4+ look out of the section. Record them for approach coverage, but don't score frontages beyond the section. Forward and reverse are viewing directions, not a claim about legal travel.

| Station | Section / way (m) | Target lat, lon | Forward / reverse bearing | Game wall setback L / R (forward) | Public viewer (Apr 2026) |
|---|---|---|---|---|---|
| P0 | 0 / 100 | 17.389611, 78.491131 | 120.9° / 300.9° | 4 m / 19.75 m | [B 100](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=17.389611,78.491131) |
| P1 | 25 / 125 | 17.389495, 78.491334 | 120.9° / 300.9° | 28.75 m / 19.5 m | [B 125](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=17.389495,78.491333) |
| P2 | 50 / 150 | 17.389413, 78.491552 | 109.7° / 289.7° | 8.25 m / open | [B 150](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=17.389413,78.491552) |
| P3 | 75 / 175 | 17.389336, 78.491774 | 112.4° / 292.4° | 25.75 m / open | [B 175](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=17.389336,78.491773) |
| P4 | 98 / 198 | 17.389257, 78.491974 | 112.4° / 292.4° | 6.5 m / 7.25 m | [B 200](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=17.389251,78.491991) |

- **Method:** lengths are summed in the pack's east/south grid, and each station is interpolated on its containing edge. Bearings are the local tangent, clockwise from true north. Every station is within 2 m of #207's query point, so a reviewer can open the same place.
- **Setbacks:** the first mapped footprint hit by a ray perpendicular to the centreline, up to 30 m; "open" means none was found. In the reverse view, the sides swap. These measure **the game's OSM footprints**, not the real street. A real view will be checked against them.
- **Coordinates:** these are map targets, not surveyed positions or camera metadata. Don't stand in the carriageway to match the centreline. Capture from a safe public edge, record the actual position and side, and reproduce that offset in the game.

Geometry comes from the [pack at 97db07e](https://github.com/amitrathi2040/devudrive/blob/97db07eeaad105318208d2119e3008d8d4df85f6/public/kachiguda.json), extract dated 2026-12-31. © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0.

## Source ledger

[ledger.json](ledger.json) has one record per pose. The game side is filled in. The `reference` block is for the real view: source, capture date, creator, licence, along-track and lateral camera offsets, bearing error, height, pitch, horizontal field of view, held-out flag, corners, left and right wall setbacks, roofline, openings and uncertainty. **Every reference is `null` with the verdict `no cleared source`.** `publicCoverage` records which #207 viewer point the pose matches and its terms: view only.

## Why no real views are aligned yet

- **Google, Apple and Mappls:** their viewers show the lane, but no published terms allow saving, tracing or modelling from the imagery. Google §3.2.3 names 3D models built from Street View as prohibited. See the [rights table](../../provider-coverage.md). The viewer links above are for looking only; their pixels can't enter this repository or the game.
- **Open sources (#166):** Panoramax and Commons returned 0 items on either lane. Mapillary has only Dec 2017 frames on Station Road, and KartaView dates are hidden.
- **Third-party photo spheres** on way A belong to their uploaders and are excluded.

## Acquisition options and costs

No money has been committed or requested. Prices are those recorded in #164 on the dates stated there; reconfirm them before acting. Owner decisions are in [#150](https://github.com/amitrathi2040/devudrive/issues/150).

| Option | What it gives #172 | Rights | Cost |
|---|---|---|---|
| **1. Project team capture** (recommended) | Two dated daylight passes of the ten poses above, taken at 1.5–1.7 m height, level, with date, time and heading. Take them from the public road only, avoiding faces, number plates, house numbers and interiors. | Owned by the project. Commit only what the owner approves after a privacy review. | No fee. One visit on foot (about 100 m) with any phone camera. |
| 2. Contributor-licensed upload (the #166/#53 item in #150) | The same frames, as part of the ~800 m capture of ways A and B, uploaded under CC0 or CC BY-SA 4.0 to Mapillary or Panoramax by the person who takes them | As granted by the uploader; share-alike must be resolved before it is used in the game | No fee; volunteer time. |
| 3. Written derivative licence from Genesys International or Mappls (the #164 item in #150) | Dated 360° frames already captured in Apr 2026 | Only what the contract grants | **No published price; a quote is needed.** |
| 4. Live in-app viewing (Google Street View, Apple Look Around) | Players could look at the real street, but the project couldn't model from it | View only, with attribution | Google: free monthly caps, then US$7 (static) or US$2 (tiles) per 1,000 events. Apple: free daily quota with a paid developer membership. **This doesn't solve #172.** |
| 5. Cesium ion or Google 3D Tiles | A coarse textured mesh; coverage unverified | Visualisation only; no plan covers a public game | US$149–499 a month; integrator price unpublished. Not suitable. |

Whatever the source, permission must cover local retention, alignment and annotation, public comparison outputs, and redistribution of game derivatives. Viewing, downloading or paying for API access doesn't grant those rights.

## Steps once cleared views exist

1. **Pose check.** Start with a camera within 5 m of the target and within 10° of the planned bearing, at 1.4–1.9 m height. Record the actual offsets in `ledger.json`. Reshoot the view, or mark it unpaired, if it is on another approach or its uncertainty could exceed those limits.
2. **Hold out test views.** Reserve the second pass at P1–P3, both directions, for testing before anyone models from the first pass. A crop or adjacent frame from the same pass is not independent.
3. **Compare.** Render the game at each pose's **actual** position, height, yaw, pitch and field of view, label-free and at the same aspect ratio. Match the junction and visible corners first. For each wall setback, roof silhouette, opening and corner, record the observation and its uncertainty. Mark occluded or changed features rather than counting them as errors.
4. **Correct.** Log each mismatch by pose ID and map feature, then make a scoped correction with a regression test at that pose. Assess the held-out pass afterwards. #172 stays open until this is done. Recognition testing stays in #13.

## Check or regenerate

```sh
node tools/lane-alignment.cjs          # also run by tools/check.cjs
node tools/lane-alignment.cjs --write  # rewrite ledger.json after a pack or plan change
```

The tool fails if any of these stop being true:

- Way B is a public, unnamed, two-way residential road, and way A meets it inside the section.
- Pilot views 15/16 lie on the section.
- Each station is within 3 m of an official Apr 2026 #207 query point.
- Stations are spaced about 25 m apart, and each reverse view is exactly 180° from its forward view.
- `ledger.json` and the README table match the pack.
- No photograph or render is in this directory.

`pose-grid.svg` is drawn by hand from the same coordinates. `pose-grid.png` was rendered from it with `sips -s format png`.
