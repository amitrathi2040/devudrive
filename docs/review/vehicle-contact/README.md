# Contact and repair regression (#10)

Run `node tools/contacts.cjs --capture` with Chrome and `playwright-core` to reproduce the [test output](output.png). All scenes use public map data or generated fixtures. Desktop uses keyboard and mouse; the phone uses Chrome touch emulation.

The two-scooter fixture places both footprints inside a 3 m sweep and lists the farther scooter first. The nearer one must stop and account for the damage; the farther one must keep its position and speed. A second push must not add damage or play another impact. The test also covers all 11 player models in synthetic head-on, crossing, rear-end and parked contacts.

In Free drive, browser callbacks are spaced at least 125 ms apart while the game still substeps its grid physics. A car and a bicycle each meet two moving oncoming vehicles. The check verifies no overlap, no pose jump or repeat damage during the hold, and that one-tap repair survives reload. Separate mapped tests verify one-tap car and motorcycle repairs clear the crash visuals and preserve another model's saved damage; the three-step workshop check covers the bicycle.

These are controlled scenes, not continuous map drives, physical phone results, listening tests or a visual inspection of scuff geometry. Timed repairs for other classes and low-frame-rate runs in the mapped Learn, Memory and Explore modes still need coverage.
