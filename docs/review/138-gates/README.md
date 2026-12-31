# Gates and private lanes on preset routes (#138)

Source: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL, extract of 2026-12-31 08:36 UTC (same as `public/kachiguda.json`). Tags were checked against Overpass at that date. These are map tags, not field observations.

## How the game treats access
- **Restricted ways:** the bake marks a way restricted when `access` or `motor_vehicle` is `private` or `no`. These ways are drawn but aren't drivable, and they're left out of local walking and cycling routes.
- **Gates:** `barrier=gate` and `lift_gate` nodes become a closed bar across streets up to 6 m wide, and they block local routes.
- **Fixed here:** ten gates that OSM tags `access=yes` or `access=permissive` were drawn as closed bars. They now show their posts only, so they don't block driving or routing. Eight of them are permissive gates on public lanes, including the Municipal Park lift gate 45 m into the **parks** preset, where the car was stopped. A newer bake lists these gates in `openGates`. The runtime list in `public/index.html` covers the current extract.

## Audit results
In the extract there are 402 gates (377 private, 6 `no`, 8 permissive, 2 `yes`, 7 untagged, plus 2 bollards) and 631 restricted ways. `node tools/gates.cjs` walks every preset route every 3 m in Chrome:

| Route | Length | Closed gate across route | Not drivable |
|---|---|---|---|
| college, bus | 241 m | 0 | 0 m |
| clinic | 594 m | 0 | 0 m |
| school | 407 m | 0 | 0 m (was 560 m with **276 m** on ways 696324103 and 1283575220; rerouted for #130) |
| parks | 697 m | 0 (was 1, lift gate 11142873787) | 0 m |
| return | 637 m | 0 | 0 m |
| mall | 1,590 m | 0 | 0 m |
| stationMarket | 3,521 m | 0 | 0 m |

The [contact sheet](contact-sheet.jpg) shows the driver's view 18 m before each of the 20 sites where a gate (within 8 m) or a restricted way meets a preset route. The preset endpoints cover the public destinations: the station, DMart, the mall, both parks, the school, the clinic, the college and Jagdish Market. Side lanes are often only at the edge of these frames. Use the OSM IDs to find each one.

Parks lift gate, before and after: [before](parks-lift-gate-before.jpg) · [after](parks-lift-gate-after.jpg).

## Owner checklist
1. **School preset (rerouted for #130, public roads only):** the preset now starts on Street Number 21 and avoids the campus road. Sites 2 and 3 on the contact sheet show the old route. If the owner confirms the campus road is open to public cars, the campus route can be restored with an owner access correction. Original finding: after Mini Supermarket, the route turns into the Fever Hospital campus road ([way 696324103](https://www.openstreetmap.org/way/696324103), `access=private`). It leaves through a gate ([node 11909524739](https://www.openstreetmap.org/node/11909524739), `access=private`) onto Barkhatpura Road. The game stops the car 27 m in. Is this campus road open to public cars? If yes, record an owner access correction. If no, change the preset to public roads.
2. **Five lanes opposite DMart, Kachiguda X Roads** ([1300458984](https://www.openstreetmap.org/way/1300458984), [1300458985](https://www.openstreetmap.org/way/1300458985), [1322058132](https://www.openstreetmap.org/way/1322058132), [1322058133](https://www.openstreetmap.org/way/1322058133) and [1188776663](https://www.openstreetmap.org/way/1188776663)) are `access=private`. Two have private gates (12045548778 and 12045548779), and a third gate, 11038483960, is on 1188776663. Are any of these lanes actually open to public traffic?
3. **Municipal Park lift gate** (11142873787) and the **Lingampally Lane 1 lift gate** (12048730960) are tagged permissive and are now open. Is that right?
4. **Named private lanes on the station → Jagdish Market route:** Wesely Church Road (355709734) and Meena Bazar Lane (416957553). Are they really closed to cars?
5. Any other numbered frame on the contact sheet that looks wrong.

Each owner answer becomes a tested correction in `tools/gates.cjs`. Don't edit OSM without a public, verifiable source.

## Known gaps
- 36 ways tagged `motorcar=no` (with motorcycles allowed) are drivable by every vehicle, including cars, because the bake checks only `access` and `motor_vehicle`. No preset uses one, but separating cars from two-wheelers belongs to #17.
- Seven untagged gates are still drawn closed. Opening hours and locking times aren't modelled.
- The driver views are forward views along the route, not views from each gate.
- None of this is field-checked.
