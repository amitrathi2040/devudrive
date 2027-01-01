# Street-level review (#13, #15, #18)

From a clean checkout at the repository root, use Node 22+, Git, local Google Chrome with WebGL and network access to the game's jsDelivr Three.js and MapLibre dependencies. If `playwright-core` is already resolvable, skip the install.

```sh
npm install --no-save --package-lock=false playwright-core@1.66.1
node tools/check.cjs
node tools/street-check.cjs laptop --full
node tools/street-check.cjs phone
node tools/street-check.cjs tablet
```

Each run serves only the HTML and baked map on a temporary loopback port, opens a fresh headless Chrome context and prints a new ignored `node_modules/.street-check/<profile>-…` directory. Keep JPEGs and `report.json` local. The report maps numbers to public positions (longitude, latitude), heading `h` (radians clockwise from north), route metres `d` (unused for ordinary lanes), HEAD, browser, CSS viewport, map source and timing. Check `git status` separately for local edits. Compare by view ID and pose, not file number alone.

The tool calls the game's route decoder and street renderer directly. It replaces live tile queries with empty results, seeds randomness, hides moving vehicles and freezes the scene. It uses the walking camera at 1.62 m, suppresses canvas text before texture creation and exports only WebGL pixels, excluding DOM guidance. Inspect for leaked clues before showing images, especially after signage changes. These are synthetic views based on the bundled © OpenStreetMap contributors extract (ODbL); façades, signage, widths and scenery can be inferred. No external photos are bundled.

Default: six outbound views every 100 m through 500 m, a reverse station view and two unnamed residential ways (28110954 and 28110959, unrestricted in the extract). `--full` adds views approaching each of 12 decisions from both sides, about 8 m away. Reverse headings are for comparison only; they do not establish legal reverse travel.

`node tools/street-check.cjs recognition` makes the fourteen 960×540 views for the [standalone recognition kit](recognition-benchmark.md), adding a 300 m reverse corridor view, an additional ordinary way, a reverse ordinary view, and two fixed Ward 80 samples. It allows only the loopback server and the game's JS CDN. Review every frame for leaked names before using it as a test cue.

Every profile checks the full stationMarket snapshot: 3,500–3,540 m baseline, increasing distances, ordered turns on vertices, finite interpolation with at most 1.01 m displacement per metre, and coverage by baked asphalt triangles every metre including the endpoint. Gap ranges are inclusive sample indices (last index rounds length up). Nonzero exit means investigate gaps, changed assumptions, browser errors or failed frame checks including blank/repeated images. Review any changed route or lane IDs before updating baselines. Sampling can miss sub-metre breaks; it does not check lane connectivity, collisions or traversability.

## Local evidence — game 6692009, Chrome 159.0.8154.113

`tools/check.cjs` passed. All three runs passed: 3,520.67 m, 12 decisions, 3,522 samples, zero uncovered. Serving an in-memory copy with empty asphalt instead flagged samples 0–3521. Spot review: laptop 07 showed station arches and a blank yellow board; 08 showed a side junction, shutters and awnings. Both lacked HUD text. No real-world comparison performed.

| CSS viewport | Views | First build / subsequent range (ms) |
| --- | ---: | ---: |
| Laptop 1366×768 full | 33 | 770 / 20–51 |
| Phone 390×844 | 9 | 137 / 22–54 |
| Tablet 820×1180 | 9 | 135 / 23–50 |

Times include scene rebuild, render and pixel probe, excluding JPEG encoding. These are desktop Chrome viewport samples, not device FPS. Touch input, saved preferences, other engines, standalone packaging, CDN failure handling, hosting configuration and rollback remain untested.

## Ward sampling

The expanded extract also samples one eligible residential way per 500 m cell in the mapped ward. The view count changes with data updates. On the initial Ward 80 build there were 11 such views: 44 laptop frames with `--full` and 20 phone frames without it. Both runs sampled 3,522 route points with no uncovered asphalt. These results establish renderability and geometry continuity only.

## Independent review still needed

Match dated, rights-cleared public references to the same position, height, heading and framing. Record source, licence, date, pose differences and inferred details. Shuffle anonymous images without the report; ask independent reviewers to identify each location before revealing references. Count correct / attempted including unknowns, separately for station and ordinary lanes. Record mismatches by view ID, expand ward coverage and repeat on physical devices. After first-stretch approval, audit both directions through Sultan Bazar, Tilak Road, Abids, Chirag Ali Lane and Jagdish Market for junction geometry, names, landmarks and shopfront visibility. Keep unnamed lanes unnamed. Post aggregate results only, without personal data or private imagery.
