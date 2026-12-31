# #93 · Shops and people with somewhere to be

Run `node tools/street-realism.cjs` with Chrome and `playwright-core`. To regenerate these views, append `--capture 981ae8771430e12961b5e8ec181b9de132976b66 docs/review/street-life`. The base revision and the working copy are served with the same bundled map. Each before/after pair uses the same pose. Traffic, damage and individual walkers vary between runs.

- `*-shops.jpg`: a first-person view on foot, standing across the street from the busiest estimated shopfront. In the after views at Jagdish Market, ground-floor bays carry trade boards (stationery, mobile repairs, tailor, hardware, general store, medical and so on) with English and Telugu text and visible wares. Keepers stand at their counters, customers browse, and people run errands between shops. Before, the same bays were blank walls and shutters.
- `*-footpath.jpg`: walkers now commute along long stretches, wait at bus stops, gather for tea or chat, and pause on phones. Before, every figure paced back and forth over about one metre.
- `*-{market,station,residential}.jpg`: the matching views from the car.

The test asserts, at the market and the hospital: at least 15 estimated shopfronts in at least 5 trades, only generic board text, at least 3 keepers and 3 browsers, at least one errand, at least half of people with a task, and no pacing. Walkers' whole paths are checked against buildings and props.

**These shops are estimates, not mapped facts.** Trades are guessed from the street's OSM context (market, hospital, station, residential), and boards use generic trade names only, never real business names or logos. Mapped shop points (`tradeOf`) bias the guess where they exist. Check plausibility on the ground (#13, #22).
