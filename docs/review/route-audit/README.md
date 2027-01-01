# #130 · Practice routes against reality

The owner decided on 1 January 2027 to put route accuracy first. Use the [printable audit](print.html) for all eight current car presets: download the HTML, open it in a browser, and print. It includes both route endpoints, an overview map, every intermediate instruction (including “Continue”), links to dated mapped way evidence, and ✓/✗ boxes. Mark only what you actually observe; route accuracy and recognition are separate checks. Record field follow-ups on [#150](https://github.com/amitrathi2040/devudrive/issues/150).

Regenerate it with `node tools/route-audit-print.cjs --capture` after updating presets or `kachiguda.json`; `node tools/route-audit-print.cjs --check` checks that the committed HTML still matches the current routes and renders with both marks for every row. The tool uses `routeSnapshot` from the game and matches the immediate approach and exit to the dated local extract. It does not fetch current street data or confirm turn restrictions.

## Turn-by-turn sheets

Run `node tools/route-audit.cjs [school|parks|mall]` with Chrome and `playwright-core`. For each route the tool:
- starts a Learn ride from the public preset;
- places the car 22 m before every decision, facing along the route;
- saves the driver's view to `<route>/turn-NN.jpg`;
- writes `<route>/turns.json` and builds `<route>-sheet.jpg`.

Each tile shows the instruction, the street the car is on and the junction's public coordinates. A yellow ⚠ marks an inferred divider within 12 m of the junction. Dividers are inferred from parallel one-way pairs rather than mapped, and #116 showed they can be wrong.

The school route was rerouted onto public roads for #130. The old route ran 276 m along the Fever Hospital campus road (way 696324103, `access=private`) and left through private gate 11909524739 (#138). Mini Supermarket's only mapped road access is that campus road, so the route now starts on Street Number 21, 85 m away. Run `python3 tools/school-route.py 78.499832,17.397016` to recompute it. The campus route will be restored if the owner confirms the road is open to the public. [Before and after map](school-reroute.png).

| Route | From → to | Decisions | ⚠ inferred divider at junction |
|---|---|---|---|
| school | Street No 21, near Mini Supermarket → Arya Bhatta Primary School | 2 | none |
| parks | Municipal Park → Sundarayya Park | 5 | turns 2, 3 |
| mall | Kachiguda station → Maheshwari Parmeshwari Mall | 5 | turn 3 |

When reviewing each tile, check:
- **Is this turn possible here?** Look for a divider, a gate or a one-way in the way.
- **Does the approach look like this?** Check road width, divider or none, and the corner buildings.
- **Is there something a child would recognise** at the corner: a shop, temple, school, bus stop or sign?
- **Is the street name right?** Many lanes are unnamed in OpenStreetMap.

Station → Jagdish Market is reviewed separately in #15.

## In-game Wrong here report

In a ride, open **⋯ → Wrong here?**. Pick what's different, add an optional note and save. The report stores:
- the nearest OpenStreetMap way and its street name;
- the simulated spot (5 decimal places) and heading;
- the destination and next instruction, plus the stable preset `routeId` and one-based upcoming `step` when available (`step` is null outside an intermediate preset instruction);
- the date.

Reports stay in this browser's local storage. **Download reports (JSON)** exports them so an agent can turn each one into a tested correction. Review the download before sharing: exclude private locations and personal details, including in notes. "There is no divider here" takes effect immediately on that device for the paired carriageways nearby, using the same mechanism as #116.

`desktop-menu.jpg`, `desktop-dialog.jpg`, `phone-menu.jpg` and `phone-dialog.jpg` in `docs/review/wrong-here/` show the ⋯ entry and the dialog on desktop and on a Pixel 7.

`node tools/wrong-here.cjs` checks the flow on desktop and on a Pixel 7:
- the report saves with its way and spot;
- a "no divider" report removes the divider at once and after a reload;
- typing a note doesn't drive the car;
- the dialog fits the screen with choices at least 40 px tall;
- reports export as JSON.
