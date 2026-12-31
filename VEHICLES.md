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

## Hyderabad fleet · #7

The garage and traffic use Indian-market size classes. The names describe the class only. Every body is original procedural geometry: no manufacturer logo, badge, texture, photo or third-party model is bundled, and grilles, lamps and trim are generic shapes.

| Slot | Class | Length × width × height | Wheelbase | Source |
| --- | --- | ---: | ---: | --- |
| 0 | Swift-class hatch (default, white) | 3860 × 1735 × 1520 | 2450 | [CarDekho](https://www.cardekho.com/maruti/swift/specs) |
| 1 | WagonR-class tallboy | 3655 × 1620 × 1675 | 2435 | [CarDekho](https://www.cardekho.com/maruti/wagon-r/specs) |
| 2 | Creta-class compact SUV | 4330 × 1790 × 1635 | 2610 | [CarDekho](https://www.cardekho.com/hyundai/creta/specs) |
| 3 | Alto-class mini | 3530 × 1490 × 1520 | 2380 | [CarDekho](https://www.cardekho.com/maruti/alto-k10/specs) |
| 4, 13 | Dzire-class sedan / city cab | 3995 × 1735 × 1525 | 2450 | [CarDekho](https://www.cardekho.com/maruti/dzire/specs) |
| 6 | Jupiter-class family scooter, 90/90-12 both | 1848 × 665, seat 790 | 1275 | [BikeDekho](https://www.bikedekho.com/tvs/jupiter/specifications) |
| 8 | Splendor-class 100 cc, 80/100-18 both | 2000 × 720, seat 785 | 1236 | [BikeDekho](https://www.bikedekho.com/hero/splendor-plus/specifications) |
| 9 | Classic 350-class, 100/90-19 → 120/80-18 | 2145 × 785, seat 805 | 1390 | [BikeDekho](https://www.bikedekho.com/royal-enfield/classic-350/specifications) |

Dimensions in mm. Only these specification facts were used. Glasshouse, roofline, lamp and grille shapes are inferred to separate the silhouettes: the hatch has blacked-out pillars and a dropping roof, the tallboy is upright with tall rear lamps, the SUV has roof rails and cladding, and the sedan has a short boot. The commuter motorcycle reuses the measured Shine layout stretched to its wheelbase, adding a headlamp cowl, side panels, tank stripes, a grab rail and a sari guard. The 350 has a round nacelle with pilot lamps, teardrop tank, sprung saddle, deep mudguards and a long silencer. The family scooter adds a chrome apron garnish, two-tone inner panel and backrest to the Activa layout.

The auto-rickshaw is yellow with a black or a green canopy, has a single front wheel and carries a seated driver. The 9.6 m city bus is red or green with a cream belt, kerbside doors on the left and an amber KACHIGUDA/కాచిగూడ destination board. Liveries are generic; no operator name or mark is drawn. In Explore, buses pull up at mapped bus stops ahead and wait six seconds.

Street traffic is about half two-wheelers and a quarter autos, plus up to two buses and a few cars. Each vehicle's static parts are merged per material: at the station start with heavy traffic, the 20-vehicle fleet drops from 1869 to 556 draw calls, while triangles rise from 120k to 150k. The player hatch drops from 137 meshes to 40. Plates stay with #118's fictional `DD` series; a `TG` prefix is that issue's decision. Parked kerbside two-wheelers and cars are still block-built static scenery. Independent recognition (#13), driver view, steering articulation and phone frame timing on physical devices remain open.
