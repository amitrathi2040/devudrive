# Explore driving checks (#42)

From the repo root with Chrome and `playwright-core` available, run
`node tools/driving.cjs`. Add `--capture` to regenerate [the measured output](output.png).
The page uses the game's Three.js CDN and local Kachiguda map bounds (© OpenStreetMap contributors).

The test steps `driveTrip` at 30 Hz on a synthetic straight road. It supplies pedal and steering
state directly, skips HUD and routine frame painting, and runs `streetFrame` for feedback samples.
The speed table shows automatic, undamaged vehicles at full throttle. The test checks all 11 caps,
compares launch speeds across classes and checks both steering directions.

- Start at 10 m/s behind a hatch moving at 5 m/s, 15 m ahead. At 3.3 m lateral separation
  the player covers the same 45.5 m in three seconds as on an empty road. In line, both stop,
  with scuffs, 28 damage and one impact burst.
- Brake from 12 m/s while holding gas: 8.8 m to rest versus 16.7 m coasting over 1.5 s.
  Check the brake lamp, triangle tone and camera pitch delta one tick after each event.
  With reduced motion the pitch deltas are zero; audio and damage persist.
- Step two AI cars through `roamingTraffic` on connected edges. Both hold still for two seconds
  on red, then cross the 100 m junction within five seconds of green without overlap or despawn.
  See `tools/signals.cjs` for mapped approaches and head visibility.

Desktop Chrome, simulated timing and geometry. Audio checks observe source starts, not loudness.
Physical controls, vibration, perceived handling and congested multi-way junctions need separate review.
