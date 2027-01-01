# Deterministic route drives (#288)

```
node tools/route-drive.cjs                         # every station route in Learn and Test my memory, plus one Plan my own trip
node tools/route-drive.cjs --routes 0,6 --styles learn
node tools/route-drive.cjs --styles plan --record  # refresh tools/route-drive-osrm.json from the public OSRM router
```

Needs Chrome and playwright-core. The suite seeds `Math.random`, turns traffic off and steps the game at a fixed 60 Hz. Before driving, the fixture caps the leftward spawn offset at a quarter of the road width. The pilot follows the suggested route with pure pursuit and anticipates sharp turns using the car's turning radius. A drive fails on any blocked frame, kerb slide (even if recovered), page error or failure to arrive. `firstBlock` records the first contact and nearby route clearance.

![Five identical runs: all 17 drives arrived with zero blocked frames and zero kerb slides.](output.png)

`tools/phone-touch.cjs` now uses the same approach for its touch drive-and-steer check. Touch events are still real, but the ride advances only in fixed 60 Hz steps, and the test waits for the game to receive each input instead of sleeping. Before the change, CPU throttling through CDP made it fail: drag read −0.889 at 8× because the last move hadn't arrived yet, and speed read 0 at 16×. After it, every run at 1×, 8× and 16× reads the same 10.6 km/h and drag −1.
