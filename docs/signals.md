# Explore signal audit (#40)

Run `node tools/signals.cjs` from the repository root with Chrome and `playwright-core` available to Node. Chrome needs WebGL and access to the game's Three.js CDN. Add `--capture` to regenerate [the output screenshot](review/signals/output.png). Playwright serves the local HTML and map in memory. The online tile map is stubbed.

The packed [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) data has **20 signal nodes and 32 incoming road segments**. The test rebuilds each district, matches directions from the raw road vertices respecting one-way flags, checks for unmapped head keys, and verifies three attached lenses per approach. A controlled clock samples green, amber and red materials on every head.

## Close approaches (#216)

The old 1.04 m upstream face disappeared above the windscreen on longer segments as the driver approached. The simulated arm now carries the face 6 m beyond the node (at least 10.5 m from the segment start). Shared faces are staggered laterally to clear poles and scenery, including a separate offset on the positive-Z approach to `10727855887`. The mapped reference still controls stopping and phases.

Run `node tools/signals.cjs --moving --capture` and repeat with `--baseline 1d580f0` for the previous HTML against the same map. Each incoming direction starts at min(5 m, segment length), coasting from 4 m/s through three 100 ms `driveTrip` steps on red. Count only lens pixels clear of the cockpit canvas in **every** frame. In Chrome at 1280 × 800 and emulated touch 844 × 390, day and night, **4/32 → 31/32** passed per condition (384 frames per revision). Captures combine world and cockpit at Ajantha Gate Junction, way `313336425`. Quiet roads, no HTML HUD, short samples, no physical phone or human recognition test.

Way `280699549` into `10727855887` passes the distant check but the close view runs into a facade. This is the same approach without an AI edge. Keep it visible in the denominator; investigate road/building overlap separately.

## Source coverage

`python3 tools/signal_source.py` (Shapely 2.1+, Overpass) checks the full pack bounds at `2026-12-31T08:36:07Z`. All 20 `highway=traffic_signals` IDs and decimetre positions match; no extra or duplicate rows. The wider tag query also found [Chaderghat Rotary](https://www.openstreetmap.org/node/3158856616) (`traffic_signals=yes` only). Overpass `node(3158856616);out;way(bn);out tags;` at that date returned no parent way. The nearest packed road vertex is 10.6 m away, shared by three ways. Do not guess a direction or snap it to them.

Independent leads checked Jan 1: [DataMeet Hyderabad](https://github.com/datameet/Municipal_Spatial_Data/tree/master/Hyderabad) lists area, ward and zone boundaries; [ArcGIS public search](https://www.arcgis.com/sharing/rest/search?q=Hyderabad%20traffic%20signals&f=json) returned zero hits. The [police branch](https://www.hyderabadpolice.gov.in/traffic_branch.html) points to an HTP site whose certificate could not be verified here. No additional approach-level inventory was established. Unmapped control remains unknown, including near the station. Absence is not evidence of an uncontrolled junction.

## Reading the rows

- **View m** is distance along the incoming segment, capped at 15 m. The driver camera faces down the lane at the AI lateral offset. **Red px** counts bright red pixels that dim when just that lens is hidden, in a 64 px square around its projected center clamped to the framebuffer. At 1280 × 800, all 32 approaches cleared the 10-pixel threshold, up from 25 on `fed634e`. Seven views at 2.3–7.7 m previously returned zero. This samples the WebGL scene before HUD overlays; it does not measure human recognition or street-label legibility.
- **Stop m** is remaining distance along a matching roaming graph edge, measured from the AI vehicle center. One isolated vehicle starts at 5 m/s with the player moved clear. At 30 steps/s it must stay on the edge for five seconds of red, hold still for the final second, then advance within half a second of green. All 31 matched approaches passed. Two start inside the nominal 3 m gap and stop immediately (2.33 and 2.58 m). Way `280699549` into node `10727855887` has no matching AI edge; inspect graph eligibility before assuming traffic can use it.

The check fails on missing heads, phase or driving regressions, any visibility gap, new AI gaps, or coverage below 20 nodes / 32 approaches. Review the missing edge when updating the extract. This is a controlled desktop sample, not continuous driving, mobile or field evidence. Only the signal nodes are mapped; mounting, grouping, timing, traffic and roadside animal activity are simulated.
