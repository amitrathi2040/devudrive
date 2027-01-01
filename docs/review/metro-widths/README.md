# Metro carriageway widths near Basant Talkies Road (#226)

**Result: no width change.** The two one-way carriageways under the Green Line are baked at 6.3 m each, two 3.15 m lanes from `lanes=2`. No mapped evidence supports a different width. The narrow feel in the game comes from two other problems: Metro supports stand inside the southbound carriageway, and one mapped building overlaps the northbound asphalt. Both are recorded as follow-ups, not width fixes.

## Sources

- Extract: `public/kachiguda.json`, OSM snapshot 2026-12-31T08:36:07Z, © OpenStreetMap contributors, ODbL 1.0.
- Live OSM checked 2027-01-01: [way 1318600447](https://www.openstreetmap.org/way/1318600447) v2 and [way 312540040](https://www.openstreetmap.org/way/312540040) v11, both 2025-07-09. Both are `highway=secondary`, `oneway=yes`, `lanes=2`, `maxspeed=60`, with no `width`, `width:carriageway` or `sidewalk` tags.
- Green Line running tracks: [way 96587163](https://www.openstreetmap.org/way/96587163) v50 and [way 611277268](https://www.openstreetmap.org/way/611277268) v22 (`railway=subway`, `bridge=yes`, `layer=4`). Both are mapped, but the game draws only one track per corridor.
- [Building 417235157](https://www.openstreetmap.org/way/417235157) v1, 2016.

The [2015 HMRL release](https://hmrl.co.in/wp-content/uploads/2023/04/Media-Release-Dec-25-2015.pdf) describes proposed widening on named stretches, not measured widths for these segments. No dated survey or rights-cleared, location-matched street imagery with physical dimensions was found.

## Cross-sections of the baked map

`node tools/metro-width-audit.cjs` samples way 1318600447 at 25%, 50% and 75% of its length. `t` is measured in metres along the normal from that way's centreline; positive is towards 312540040. These are measurements of baked geometry, not the real street.

| Sample (lat, lon) | Centreline separation | Asphalt at 1318600447 | Asphalt at 312540040 | Outer footprint clearance (− / +) |
|---|---:|---|---|---|
| 25% (17.391170, 78.489106) | 6.66 m | −3.15 to 3.18 (6.34 m) | 3.55 to 9.85 (6.30 m) | 1.07 / 6.51 m |
| 50% (17.391506, 78.489190) | 5.90 m | −3.18 to 6.66, shared | same shared interval | −1.08 / 34.82 m |
| 75% (17.391846, 78.489254) | 6.81 m | −3.19 to 3.18 (6.37 m) | 3.65 to 9.93 (6.28 m) | 7.11 / 7.67 m |

On the same normals, the two mapped Metro tracks (live OSM, above) measure as follows:

| Sample | 312540040 | Track 96587163 | Track 611277268 | Midpoint between tracks |
|---|---:|---:|---:|---:|
| 25% | 6.69 m | 6.40 m | 13.24 m | ≈9.8 m |
| 50% | 5.97 m | 4.59 m | 11.07 m | ≈7.8 m |
| 75% | 6.83 m | 4.99 m | 11.14 m | ≈8.1 m |

**Why widths were not changed**
- The OSM centrelines are only 5.9–6.8 m apart, and two 6.3 m carriageways already meet between them (0.4–0.5 m strip, none at 50%). Widening either way would merge them further without making room for a median. Narrowing them would be a guess.
- The viaduct midpoint between the two mapped tracks, where supports would normally stand in a median, falls 1.3–3.1 m outside the 312540040 centreline. That puts it inside a 6.3 m carriageway. The road lines and the Metro tracks can't both be correct relative to a central median. That needs ground truth, not a width adjustment.
- At 50%, mapped building 417235157 overlaps the baked asphalt by 1.08 m. This is a footprint or centreline alignment problem. It doesn't prove a building stands in the road.

## Where the game puts Metro supports

`node tools/metro-width-audit.cjs --columns` reproduces `buildMetro()`: supports every 26 m on the deck centre, 1.98 m off the single mapped track. Ten consecutive supports over about 230 m lie within 0.14–2.62 m of the 312540040 centreline, inside its 3.15 m half-width. None is within 6.5 m of 1318600447. Supports are drawn without collision, so southbound drivers see a pillar in their lane and can drive through it.

## Matched driver views

`node tools/metro-width-views.cjs` starts a ride in Chrome and places the car in the nearside (left) lane, 1.6 m left of each centreline, facing each way's direction of travel at the three samples. It uses the driver-seat camera. It captures desktop at 1280 × 800 and Pixel 7 at 412 × 839, and [`views.json`](views.json) records positions and bearings. These are game renders, not photographs.

| | 25% | 50% | 75% |
|---|---|---|---|
| Southbound 312540040 | ![Southbound at 25%: a Metro support stands in the driving lane](desktop-312540040-25.jpg) | ![Southbound at 50%: a support straight ahead in the lane](desktop-312540040-50.jpg) | ![Southbound at 75%: a support in the right of the lane](desktop-312540040-75.jpg) |
| Northbound 1318600447 | ![Northbound at 25%: supports along the right edge](desktop-1318600447-25.jpg) | ![Northbound at 50%: mapped building 417235157 intrudes on the left](desktop-1318600447-50.jpg) | ![Northbound at 75%: clear lane with supports to the right](desktop-1318600447-75.jpg) |

Phone views use the same positions: `pixel7-*.jpg`.

## Unknowns and follow-ups

- Actual carriageway, median and footpath widths, and where the support row sits, are unknown. The on-the-ground check is listed in [#150](https://github.com/amitrathi2040/devudrive/issues/150).
- Support placement inside the southbound carriageway and drive-through supports are tracked in [#263](https://github.com/amitrathi2040/devudrive/issues/263).
