# Deterministic route drives (#288)

```
node tools/route-drive.cjs                         # every station route in Learn and Test my memory, plus one Plan my own trip
node tools/route-drive.cjs --routes 0,6 --styles learn
node tools/route-drive.cjs --styles plan --record  # refresh tools/route-drive-osrm.json from the public OSRM router
```

Needs Chrome and playwright-core. The suite seeds `Math.random`, turns traffic off and steps the game at a fixed 60 Hz. It steers with pure pursuit along the suggested route, so the same game code gives the same result every time. A drive fails if it doesn't arrive, if any frame is blocked by a kerb, or if the page throws. On failure, `firstBlock` records where it stopped and how far the route is from the kerb around that point.

![Before: the old QA bot's mixed results on each commit. After: 17 drives arriving in 5 identical runs. Also shows an injected kerb regression being caught.](output.png)
