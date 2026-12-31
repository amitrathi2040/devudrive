# #74 · #75 · #76 · Hyderabad street realism

Run `node tools/street-realism.cjs` with Chrome and `playwright-core`. To regenerate the views, append `--capture 2946d042b0d375726ca419386a75fb1c6da05301`. That base revision and the working copy are served on one ephemeral loopback port with the same bundled map. Each pair uses the same parked or on-foot pose. Traffic positions, damage and road-report availability can vary between runs.

## Crowds (#74)

`before-*-footpath.jpg` and `after-*-footpath.jpg` are first-person views on foot along the busiest nearby footpath at the station approach (Kachiguda Station Road), the Jagdish Market lanes and a residential lane. `before-*.jpg` and `after-*.jpg` show the matching street view from the car.

Before, every figure used the same body, trousers and shoes. There were only two skin tones and seven shirt colours, and all figures walked in step. After, each pedestrian gets one of nine attire sets: casual, office, salwar kameez with dupatta, saree with pallu, school uniform with backpack, older adult in kurta or lungi, abaya with headscarf, delivery jacket with an unbranded box, and vendor with a head basket. Each set has its own palette. People also vary across seven skin tones, height, build, hair or head covering, footwear, props, walking rate, stride and phase. A few stand still, some with a phone. Nearby people never share the same outfit and palette, and no three in a row share an attire type. Two-wheeler riders in traffic now vary their jacket, trousers, hands and cargo.

The test asserts this on the Jagdish Market street: at least 6 attire types and 5 skin tones, a height spread above 0.2, and no clone runs.

These figures are illustrative primitives, not portraits or scans. No third-party models or textures were added. Attire is a plausible mix, not a census, and the outfit weights are estimates. Check how recognisable and respectful the crowd feels with local reviewers (#13).

## Buildings stay solid (#75)

At the station, Jagdish Market, a residential lane and Aditya Hospital, the test checks:

- no walker, including its whole walk range, is inside any OSM building footprint;
- no traffic lane centre crosses a rendered footprint;
- no AI vehicle is visible inside a footprint after 4 s of simulation.

A ward-wide probe of 28 street samples found up to 23 of 64 walkers inside buildings at each location before the change (21 of the 22 samples with walkers had at least one), and 0 after.

Walker spawns now reject points within 0.4 m of a footprint. Traffic lanes that pass within 0.45 m of a footprint are removed from the roaming graph, unless OSM tags the way `tunnel=building_passage`. New AI vehicles must spawn on mapped ground, on a legal lane and fully clear of footprints. About 7 to 11% of local lanes close because mapped footprints overlap the mapped carriageway. Those lanes lose AI traffic, but stay drivable for the player.

## Off-road exploring (#76)

`after-open-ground.jpg` shows Explore leaving the road onto open paving near the station approach, capped at 15 km/h. `after-building-blocked.jpg` shows the car stopped at a building face between parked two-wheelers.

Open ground means within 14 m of a mapped street and clear of building footprints, railway lines and platforms, footpaths and steps, people, and street furniture such as poles, trunks, planters, carts and parked bikes. The status line explains each block. Guided (Learn) and Memory run (Test) keep the existing kerb limit and show "Guided and memory runs stay on real roads". The test drives into open ground in Explore, then repeats the same drive in Learn and Test, and drives at a building.

The extract has no parking, landuse, wall or water polygons. Open ground is therefore inferred from what is *not* mapped as solid, not from tagged parking areas. Fences and walls without a footprint are not blocked. Adding `amenity=parking`, landuse and barrier geometry to `tools/kachiguda.py` would let Explore use explicitly tagged surfaces.

Source: `public/kachiguda.json`, © OpenStreetMap contributors, ODbL 1.0, extract timestamp 2026-12-31T08:36:07Z. No new map data.
