# Commuter model references · #7 / #8

BikeDekho India specification tables (dimensions, features, tyres and brakes):

| Reference | Wheelbase | Seat height / length | Width | Front → rear tyres |
| --- | ---: | ---: | ---: | --- |
| [Honda Activa 109.51 cc](https://www.bikedekho.com/honda/activa/specifications) | 1260 | 764 / 692 | 677 | 90/90-12 → 90/100-10 |
| [Honda Shine 123.94 cc](https://www.bikedekho.com/honda/shine/specifications) | 1285 | 791 / 651 | 728 | 80/100-18 → 90/90-18 |

Dimensions in mm. `commuters` uses metres. Axles sit at ±half the wheelbase. The nominal unloaded radius is half the rim diameter in inches × 25.4 plus the section width in mm × aspect ratio / 100. Both references list 130 mm drums; the hub cylinders represent these. Seat height sets the crown of the rider cushion; length guides its longitudinal diameter. Published width is a grip-span estimate, excluding mirrors. The Shine's raised pillion pad overlaps the cushion. These are visual anchors, not surveyed bounds.

All geometry is original procedural work using the project's primitives and materials. Only specification facts were used. No third-party model, logo, texture or reference photo is bundled. Panel contours, trim, helmet, clothing, reach and joint angles are inferred. The Activa rider sits upright with soles on the step-through deck; the Shine rider leans over the tank with feet on pegs.

## Review

Chrome/Playwright comparison against `6692009`: isolate the orange garage selection on a plain background without UI, looking at (0, 0.9, 0) from (0, 1, −3.7), (3.7, 1, 0) and (0, 1, 3.7), vertical FOV 36°. Check unequal scooter wheels, apron and bench versus the exposed motorcycle fork, tank and exhaust. Check gloves at grips, soles and rear light clearance. Measured wheel mesh minima within 0.001 mm of ground at rest. The garage displays wheelbase, seat height and rim sizes.

The existing wheel groups and lamp materials remain connected. In motion the street renderer still uses a common 0.34 m rolling radius; steering articulation, brake response and moving contacts need separate review. Driver view, independent recognition, additional regional models, animated transitions, pedestrian work and mobile performance remain open.
