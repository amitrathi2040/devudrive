# Metro supports clear of carriageways (#263)

Support positions are estimates: the game places one every 26 m along the mapped running track ([#208](../transit/README.md#pillar-identifiers-208)). Before this change, 120 of the 205 estimated spots over the Kachiguda extract stood on a baked carriageway. On the one-way pair near Basant Talkies Road ([#226](../metro-widths/README.md)), that put a pillar in the southbound driving lane. Pillars had no collision, so a car could drive through them.

## Change

- `buildMetro()` keeps the alignment, decks, stations and trains unchanged. It now only records each estimated support spot.
- `buildStreets()` draws each support at the nearest spot that is clear of every carriageway (at least 1.45 m from the asphalt edge, beyond the footpath edge) and of mapped footprints:
  1. First it tries under the normal crosshead: up to ±12 m along the span and up to ±2.8 m across.
  2. If nothing is clear, it tries a verge column 4–10 m to the side, with the crosshead cantilevered back to the deck.
  3. If neither works, the support is left out rather than drawn in a lane. This applies to 8 of 205 in the extract.
- Supports are solid (`trip.pillarAt`). They stop a car both on the carriageway and on open ground in Explore, with the notice "Metro pillar · solid, steer around it". Pedestrian placement avoids them.

Real pillar positions and IDs are still unverified. Confirming them is listed in [#150](https://github.com/amitrathi2040/devudrive/issues/150).

## Matched views

Southbound one-way way 312540040 under the Green Line, in the nearside lane at 25%, 50% and 75% of the #226 samples. These are game renders of the OSM extract (© OpenStreetMap contributors, ODbL), not photographs. Left: main `0452f18`. Right: this change.

| | Before | After |
|---|---|---|
| 25% | ![Before at 25%: a support in the lane](desktop-south-25-before.jpg) | ![After at 25%: support on the left verge, lane clear](desktop-south-25-after.jpg) |
| 50% | ![Before at 50%: a support straight ahead in the lane](desktop-south-50-before.jpg) | ![After at 50%: supports along the left verge](desktop-south-50-after.jpg) |
| 75% | ![Before at 75%: a support in the lane ahead](desktop-south-75-before.jpg) | ![After at 75%: support on the left verge, lane clear](desktop-south-75-after.jpg) |

Pixel 7 at 50%: [before](pixel7-south-50-before.jpg), [after](pixel7-south-50-after.jpg).

## Reproduce

`node tools/metro-supports.cjs` samples both Metro corridors every 150 m inside the extract. It asserts:
- every placed support is at least 1 m clear of a drivable carriageway edge;
- at most 5% of supports are left out;
- a car driven at a support on open ground in Explore stops with the pillar notice.

Run it with `--capture 0452f18` to regenerate these views.
