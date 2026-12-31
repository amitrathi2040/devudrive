# #94 · Big crashes become a scene

Run `node tools/crash-scene.cjs` with Chrome and `playwright-core`. Append `--capture 981ae8771430e12961b5e8ec181b9de132976b66` to regenerate the views.

- `before-big-crash.jpg`: on the old build, two seconds after a 9 m/s hit at the station: a damage figure and nothing else.
- `after-big-crash.jpg`: the same moment with hazard lights, debris, smoke, an incident banner and people walking over.
- `after-ambulance-overhead.jpg`, `after-paramedics.jpg`: a white "108" ambulance has followed mapped roads clear of building footprints and stopped short of the scene. Two paramedics check everyone while the crowd watches. Afterwards, "everyone is okay", the ambulance backs out the way it came, and people return to what they were doing.

The tiers are:

- under 4 m/s, nothing beyond the existing bump;
- 4–7 m/s, a hard bump where a few people come over;
- 7 m/s and above, a big crash with the full scene.

The test drives each tier at the station and Jagdish Market. It asserts crowd sizes, ambulance arrival and stop distance, medics, the all-clear and full clean-up, and that no person or ambulance footprint is ever inside a building.

Nobody is ever shown hurt. The scene is meant to show that crashes matter, not to frighten children. Traffic hitting your parked car while you walk stays a dialogue line.
