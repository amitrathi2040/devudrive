# Hyderabad Metro street review · #41

Geometry and station positions © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Overpass, 2026-12-31. The inline coordinate extract in `public/index.html` is available under the same licence. The game displays its existing OpenStreetMap credit.

Recheck with `out geom` for the following `railway=subway` ways and `railway=station` nodes. Operator: Hyderabad Metro Rail Limited.

* Green: [1188677620](https://www.openstreetmap.org/way/1188677620) joins [96587163](https://www.openstreetmap.org/way/96587163). Sultan Bazar 7358663499, Narayanaguda 7358663501, Chikkadpally 7358663502.
* Red: [611277271](https://www.openstreetmap.org/way/611277271). Osmania Medical College 11738179187, Gandhi Bhavan 11738179194, Nampally 11738179188. Gandhi Bhavan is the Abids review point.
* [Kacheguda 307023348](https://www.openstreetmap.org/node/307023348) is South Central Railway (Indian Railways), next to `railway=rail` ways including [27951959](https://www.openstreetmap.org/way/27951959). No Metro branch here. Likewise Hyderabad Deccan Nampally 289656763 is distinct from the Metro node.

Each polyline follows selected vertices on one track, rounded to microdegrees relative to (78.4, 17.3), in longitude/latitude order. The deck is offset 1.98 m from that track; the parallel track is inferred. Segments end at sample boundaries, not termini. Nampally and Chikkadpally are outside the current baked street bounds. Station centres use the mapped nodes. Heights, pier positions, roofs, colours, train appearance and one-way 12 m/s passes are illustrative. No stops, collision geometry or surveyed clearances; existing generated buildings can overlap the deck, especially at Gandhi Bhavan.

The top-right dashboard map and its enlarged view now draw dashed Indian Railways tracks from the local pack and solid Hyderabad Metro tracks from the mapped running lines, before the deck offset. The key shows only lines in view. These are orientation aids, not routing or platform data; the [business audit](../../business-coverage.md) does not justify new shop pins.

## Pillar identifiers (#208)

The checked-in rail layer contains 92 railway and 11 platform polylines, with no support coordinates or identifiers. The separate Metro extract above contains running lines and station nodes, not surveyed pillars. The model starts its support estimate 12 m along the line and repeats it every 26 m; this spacing cannot establish pillar locations or IDs. Since [#263](../metro-supports/README.md), each estimated support is moved to the nearest spot clear of carriageways, or left out, and supports are solid.

The [operator's network map](https://ltmetro.com/metro-network-map/) and [Chikkadpally station page](https://ltmetro.com/stations/chikkadpally/) are useful for stations and access, not a reusable georeferenced pillar inventory. A [third-party directory](https://hyderabadmetromap.com/hyderabad-metro-station-list/) advertises pillar numbers for station orientation but does not establish surveyed support positions or reuse rights. No rights-cleared source pairing in-scope pillar IDs with individual positions was verified. Metro supports remain unnumbered, and the map key marks them as estimated without implying that the mapped track is surveyed support data. Field verification is tracked in [#150](https://github.com/amitrathi2040/devudrive/issues/150).

Run `node tools/rail-map.cjs` with Chrome and `playwright-core`. It checks rail styles, the Metro-only estimate notice, and phone map opening. `--capture-pillars b5c44c9` saves matched desktop and emulated phone views near Sultan Bazar.

## Matching Chrome captures

Before: `0ffdb7d`. Headless Chrome via Playwright Core, 1200 × 700, local extract, seeded scene, parked traffic fleet hidden. Render the street scene with an elevated review camera 45 m right and 38 m behind each target relative to the heading, looking at the target. Heights are camera/target metres; time is game seconds. These are inspection views, not the driving HUD.

| File prefix | Longitude, latitude | Heading (rad) | Heights | Time |
| --- | --- | ---: | --- | ---: |
| sultan | 78.484024, 17.384447 | 0.72 | 27/14 | 60 |
| narayan | 78.489958, 17.394366 | 0.29 | 27/14 | 48 |
| abids | 78.473100, 17.386107 | -0.62 | 19/9 | 10 |

At all three sites the three coaches moved 3 m each over 0.25 simulated seconds. At the public Kacheguda start (78.498936, 17.389360) no Metro corridor loaded. These checks establish placement and motion in the build, not independent landmark recognition.
