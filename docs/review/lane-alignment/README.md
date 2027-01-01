# One ordinary 98 m lane: pose grid and source ledger (#172)

[#172](https://github.com/amitrathi2040/devudrive/issues/172) · [provider coverage #164](../../provider-coverage.md) · [open sources #166](https://github.com/amitrathi2040/devudrive/issues/166) · [recognition pilot](../street-pilot/README.md)

![Pose map and ten label-free game views along way 28110959, 0–98 m](sheet.jpg)

## Which lane

The issue asked to start with [way 281764070](https://www.openstreetmap.org/way/281764070), which is exactly 98 m long, and switch only if it can't be supported. It can't: on 2027-01-01, #207 found official Google Street View at **its two ends only**. Its 25–75 m interior has only third-party 2022 photo spheres, whose rights aren't Google's to grant, and Apple Look Around doesn't cover it either.

The comparable lane is the first 98 m of [way 28110959](https://www.openstreetmap.org/way/28110959), which meets way A at its south end. It's the same kind of road: an unnamed two-way residential street, 5.4 m wide in the pack, with no restriction, and it appears in views 15/16 of the pilot. #207 recorded official Google coverage at 0, 25, 50, 75 and 100 m, all **Apr 2026**, 0–4 m from the way, with Apple and Mappls coverage on the same line. Of the ordinary lanes we sampled, this is the only one with dated, evenly spaced coverage in both directions.

## Pose grid

There are five stations, spaced 24.5 m along the packed way (0, 24.5, 49, 73.5 and 98 m). Each has a forward view, facing increasing OSM node order, and a reverse view. Each game view is rendered at 1.62 m walking height with a 63° vertical field of view. Lettering is suppressed and traffic and photo panels are hidden. Every pose is within 2 m of the public viewer query point #207 used for the nearest 25 m mark, so a reviewer can open the same place.

| Pose | Along way | Forward / reverse bearing | Lat, lon | Game wall setback L / R (forward) | Public viewer (Apr 2026) |
|---|---|---|---|---|---|
| [B000](B000f.jpg) | 0 m (west T-junction) | 98.6° / 278.6° | 17.389916, 78.490259 | open / open | [B 0](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=17.389916,78.490258) |
| [B025](B025f.jpg) | 24.5 m | 98.6° / 278.6° | 17.389883, 78.490487 | 5.75 m / open | [B 25](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=17.389882,78.490491) |
| [B049](B049f.jpg) | 49 m | 112.3° / 292.3° | 17.389831, 78.490710 | 2.5 m / 20.75 m | [B 50](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=17.389827,78.490719) |
| [B074](B074f.jpg) | 73.5 m | 119.7° / 299.7° | 17.389729, 78.490915 | open / 8.75 m | [B 75](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=17.389723,78.490927) |
| [B098](B098f.jpg) | 98 m | 120.9° / 300.9° | 17.389620, 78.491115 | 3.25 m / 20 m | [B 100](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=17.389611,78.491131) |

The setback is the first mapped building footprint hit by a ray perpendicular to the centreline, up to 30 m. "Open" means none was found within 30 m. In the reverse view the two sides swap. These are measurements of **the game's OSM footprints**, not of the real street. They are the numbers a real view will be checked against.

[ledger.json](ledger.json) holds one record per pose. Each record has the game side filled in, plus a `reference` block for the real view: source, capture date, creator, licence, camera offset, bearing error, height, held-out flag, corners, left and right wall setbacks, roofline, openings and uncertainty. **Every reference is `null` with the verdict `no cleared source`.** No mismatch has been identified, and no frontage correction is made here, because nothing cleared to compare against exists yet.

## Why no real views are aligned yet

- **Google, Apple, Mappls:** their viewers show the lane, but no published terms allow saving, tracing or modelling from the imagery. Google §3.2.3 names 3D models built from Street View as prohibited. See the [rights table](../../provider-coverage.md). You can *open* the links above to look, but their pixels cannot enter this repository or the game.
- **Open sources** (#166): Panoramax and Commons returned 0 items on either lane. Mapillary and KartaView are being checked now under #166.
- **Third-party photo spheres** on way A belong to their uploaders and are excluded.

## Acquisition options and costs

No money has been committed or requested. Prices are those recorded in #164/#168 on the dates stated there; reconfirm them before acting.

| Option | What it gives #172 | Rights | Cost |
|---|---|---|---|
| **1. Project team capture** (recommended) | Ten still photographs at the pose table above: five stations, both directions, at 1.5–1.7 m height, roughly level, with date and time. Take them from the public road only, avoiding faces, number plates, house numbers and interiors. Keep one station's pair held out for testing, never used for modelling. | Owned by the project. Commit only what the owner approves, after review for privacy. | No fee. One short visit on foot (about 100 m) with any phone camera. |
| 2. Written derivative licence from the imagery owner (Genesys International or Mappls) for way B and the station corridor | Dated 360° frames already captured in Apr 2026 | Only what the contract grants | **No published price; a quote is needed.** The owner decision is already tracked in #150 (from #212). |
| 3. Live in-app viewing (Google Street View, Apple Look Around) | Players could look at the real street, but we could not model from it | View only, with attribution | Google: free monthly caps, then US$7 (static) or US$2 (tiles) per 1,000 events. Apple: free daily quota with a paid developer membership. Does not solve #172. |
| 4. Cesium ion / Google 3D Tiles | Coarse textured mesh, coverage unverified | Visualisation only; no plan covers a public game | US$149–499 per month, integrator price unpublished. Not suitable. |

## Steps once views exist

1. Check each photo's pose against the table: within 10 m along the way, same side of the junction, within 15° of the bearing and at 1.4–1.9 m height, the same gate as the [pilot](../street-pilot/README.md). Record the measured offsets in `ledger.json`.
2. For each matched pose, record the visible corners, the left and right wall setbacks (estimated from kerb and gate lines), the roof silhouettes and the openings (gates, shutters, lanes), plus uncertainty. Compare them with the game render beside it, with labels hidden.
3. File each mismatch as a scoped correction, with a regression test that checks the game setback or opening at that pose. Test on the held-out pair only after the corrections are in.

## Regenerate

```sh
NODE_PATH=<dir with playwright-core> node tools/lane-alignment.cjs            # geometry and render checks
NODE_PATH=<dir with playwright-core> node tools/lane-alignment.cjs --capture  # rewrite this directory
```

The tool checks that way B is still a public, unnamed residential two-way in the pack. It also checks that the poses are evenly spaced and lie within 6 m of #207's query points, that each reverse view is exactly 180° from its forward view, and that every frame is non-blank, distinct and rendered at the expected eye pose with no page errors.

Game renders from the 2026-12-31 pack; map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0. The buildings are illustrative. No provider imagery, private location or photograph of people is included.
