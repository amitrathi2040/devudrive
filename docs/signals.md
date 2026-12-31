# Explore signal audit (#40)

Run `node tools/signals.cjs` from the repository root with Chrome and `playwright-core` available to Node. Chrome needs WebGL and access to the game's Three.js CDN. Add `--capture` to regenerate [the output screenshot](review/signals/output.png). Playwright serves the local HTML and map in memory. The online tile map is stubbed.

The packed [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) data has **20 signal nodes and 32 incoming road segments**. The test rebuilds each district, matches directions from the raw road vertices respecting one-way flags, checks for unmapped head keys, and verifies three attached lenses per approach. A controlled clock samples green, amber and red materials on every head.

The usual simulated mount puts the lenses 1.04 m upstream. On segments shorter than 9 m the red lens would be above the driver's view (4.16 m above eye level, about 26° of upward view). An overhead extension puts the face about 10 m from the start of the segment, with extra room for the windscreen trim. At shared nodes it also shifts toward the incoming lane to avoid other heads. The signal key and stopping reference stay at the mapped node.

## Reading the rows

- **View m** is distance along the incoming segment, capped at 15 m. The driver camera faces down the lane at the AI lateral offset. **Red px** counts bright red pixels that dim when just that lens is hidden, in a 64 px square around its projected center clamped to the framebuffer. At 1280 × 800, all 32 approaches cleared the 10-pixel threshold, up from 25 on `fed634e`. Seven views at 2.3–7.7 m previously returned zero. This samples the WebGL scene before HUD overlays; it does not measure human recognition or street-label legibility.
- **Stop m** is remaining distance along a matching roaming graph edge, measured from the AI vehicle center. One isolated vehicle starts at 5 m/s with the player moved clear. At 30 steps/s it must stay on the edge for five seconds of red, hold still for the final second, then advance within half a second of green. All 31 matched approaches passed. Two start inside the nominal 3 m gap and stop immediately (2.33 and 2.58 m). Way `280699549` into node `10727855887` has no matching AI edge; inspect graph eligibility before assuming traffic can use it.

The check fails on missing heads, phase or driving regressions, any visibility gap, new AI gaps, or coverage below 20 nodes / 32 approaches. Review the missing edge when updating the extract. This is a controlled desktop sample, not continuous driving, mobile or field evidence. Only the signal nodes are mapped; mounting, grouping, timing, traffic and roadside animal activity are simulated.
