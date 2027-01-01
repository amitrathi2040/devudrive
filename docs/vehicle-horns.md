# Vehicle horns (#203)

H sounds the selected vehicle's horn in mapped rides and academy/free drive.
Horn/Bell lives in the secondary controls menu, not the persistent HUD.
Optional driving tips teach H; the existing Profile/Settings tips toggle applies.

## Sound mapping

All sounds are synthesized locally with Web Audio. These are deliberately
approximate vehicle-class profiles, **not verified recordings of factory horns**.
The car profiles use a short pitch settling attack and filtered harmonics;
two-wheelers generally use a higher single tone, while the bicycle has two
decaying sine partials.

| Vehicle choice | Fundamentals (Hz) |
| --- | --- |
| Swift-class Hatch | 400 + 500 |
| WagonR-class Tallboy | 420 |
| Creta-class SUV | 350 + 440 |
| Alto-class Mini | 460 |
| Dzire-class Sedan | 410 + 510 |
| Honda Activa | 480 |
| Jupiter-class Scooter | 510 |
| Honda Shine 125 | 430 |
| Splendor-class 100 | 450 |
| Classic 350-class | 370 + 465 |
| Hero Stonefang bicycle | 1360 + 2020, decaying bell |
| Electric Hatch | 440 + 550 |
| Electric Scooter | 540 |
| Baleno-class Hatch | 405 + 505 |
| Nexon-class SUV | 335 + 425 |
| Pulsar 150-class | 390 + 490 |

The general twin-tone principle and 400/500 Hz starting point are supported by
[HELLA's electric twin-tone horn technical sheet](https://www.hella.com/soe/assets/documents_global/10073301a_AM0.pdf)
and [trumpet horn sheet](https://www.hella.com/MicroSite/horns/pdf/J00465_KI_TE16_EN.pdf).
The remaining tuning is illustrative, not evidence that a named vehicle ships
with those frequencies. No recordings or manufacturer artwork are redistributed.
Auto-rickshaws and heavy vehicles are simulated traffic, not selectable player
vehicles in the current garage, so they do not receive new player controls here.

Release, blur, hiding, pause, leaving a ride, mute and vehicle changes stop and
disconnect the previous voice, including a ringing bell. Multiple held inputs
share one voice until all are released. Muting does not suppress mapped traffic
and pedestrian reactions.

## Checks and review evidence

Run `node tools/check.cjs` and, with Chrome and `playwright-core` available,
`node tools/horns.cjs`. `--capture` saves matching desktop/phone screenshots and
`docs/review/vehicle-horns/comparison.wav`: hatchback, Activa, Classic-class
motorcycle, then bicycle bell, separated by silence.

When CDNs cannot resolve, `LOCAL_ASSETS=1` uses installed **matching** `three@0.160.0`
and `maplibre-gl@5.6.2` packages and an empty planner basemap. This is an isolated
audio/HUD test, not a successful CDN or production-network check. The ride still
uses the real repository scene and street data. Captures use the public
Kachiguda Station Road starting location; phone input is emulated.

Exact factory-horn recognition and physical-device listening remain unverified.
