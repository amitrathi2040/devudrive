# Deterministic route drives (#288)

```
node tools/route-drive.cjs                         # every station route in Learn and Test my memory, plus one Plan my own trip
node tools/route-drive.cjs --routes 0,6 --styles learn
node tools/route-drive.cjs --styles plan --record  # refresh tools/route-drive-osrm.json from the public OSRM router
```

Needs Chrome and playwright-core. The suite seeds `Math.random`, turns traffic off and steps the game at a fixed 60 Hz. It steers with pure pursuit along the suggested route, so the same game code gives the same result every time. A drive fails if it doesn't arrive, if any frame is blocked by a kerb, or if the page throws. On failure, `firstBlock` records where it stopped and how far the route is from the kerb around that point.

![Before: the old QA bot's mixed results on each commit. After: 17 drives arriving in 5 identical runs. Also shows an injected kerb regression being caught.](output.png)

`tools/phone-touch.cjs` now uses the same approach for its touch drive-and-steer check. Touch events are still real, but the ride advances only in fixed 60 Hz steps, and the test waits for the game to receive each input instead of sleeping. Before the change, CPU throttling through CDP made it fail: drag read −0.889 at 8× because the last move hadn't arrived yet, and speed read 0 at 16×. After it, every run at 1×, 8× and 16× reads the same 10.6 km/h and drag −1.
