# #116 · No divider opposite DMart at Kachiguda X Roads

The game infers a centre divider wherever two mapped one-way ways run parallel 5.8–14 m apart. Near DMart at Kachiguda X Roads (OSM node 14489312852), OSM maps the main roads as one-way pairs, but none of the ways is tagged with a divider. The owner confirmed from local knowledge that there is no divider there. `undividedWays` in `public/index.html` records that correction for eight carriageways: 238196322, 312540651, 312540652, 312540653, 312540654, 314807831, 1371970394 and 1536831621. Inference elsewhere is unchanged.

This describes the #116 change in isolation. The later [extract-wide audit](../divider-audit/README.md) adds further checks without replacing the owner's correction.

Run `node tools/dividers.cjs` with Chrome and `playwright-core`. It checks four things:
- Inference finds over 100 divider pieces near the store with the correction disabled, and none with it.
- The former divider spots aren't solid.
- A car can turn from the diagonal road into public side street 281764146; with the correction disabled, the divider stops it.
- Three other one-way pairs keep exactly their inferred divider.

`before-top-down.png` and `after-top-down.png` are drawn from the game's own street data around the store, at 0.3 m per pixel with north up:
- yellow: inferred divider pieces;
- red outline: side streets that meet a carriageway where a divider piece blocks the crossing;
- blue: mapped one-way carriageways;
- purple: lanes tagged `access=private`.

`before-driver-view.jpg` and `after-driver-view.jpg` show the same parked pose facing the side street.

Five lanes opposite the store are tagged `access=private` in OSM and stay restricted. If they are actually open, they need a separate owner correction and an upstream OSM edit.
