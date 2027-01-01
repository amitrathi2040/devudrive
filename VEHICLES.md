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
| 16 | Baleno-class premium hatch | 3990 × 1745 × 1500 | 2520 | [CarDekho](https://www.cardekho.com/maruti/baleno/specs) |
| 17 | Nexon-class compact SUV | 3995 × 1804 × 1620 | 2498 | [CarDekho](https://www.cardekho.com/tata/nexon/specs) |
| 18 | Pulsar 150-class, 90/90-17 → 120/80-17, 260 mm front disc | 2055 × 765, seat 785 | 1345 | [BikeDekho](https://www.bikedekho.com/bajaj/pulsar-150/specifications) |

Dimensions in mm. Only these specification facts were used. Glasshouse, roofline, lamp and grille shapes are inferred to separate the silhouettes: the hatch has blacked-out pillars and a dropping roof, the tallboy is upright with tall rear lamps, the SUV has roof rails and cladding, and the sedan has a short boot. The commuter motorcycle reuses the measured Shine layout stretched to its wheelbase, adding a headlamp cowl, side panels, tank stripes, a grab rail and a sari guard. The 350 has a round nacelle with pilot lamps, teardrop tank, sprung saddle, deep mudguards and a long silencer. The family scooter adds a chrome apron garnish, two-tone inner panel and backrest to the Activa layout.

The auto-rickshaw follows Hyderabad street photos: a yellow body, or green with a yellow bumper for CNG, under a black canopy with a patterned front band. It has a narrow upright front fascia with a black centre panel and twin round lamps, a black front mudguard, a rear grille panel, vertical tail lamps and a small rear canopy window. The 9.6 m city bus has a white upper body and roof dome. Metro Express buses are navy below with pink stripes and slashes; ordinary buses are red below with a cream belt. Both have round headlamps, kerbside doors on the left and an amber `218 KOTI`/కోఠి route board. Livery colours are original; there is no operator logo.

Street traffic is about half two-wheelers and a quarter autos, plus up to two buses and a few cars. Each vehicle's static parts are merged per material: at the station start with heavy traffic, the 20-vehicle fleet drops from 1869 to 556 draw calls, while triangles rise from 120k to 150k. The player hatch drops from 137 meshes to 40. Plates use fictional `TG` registrations with four digits. Parked kerbside two-wheelers and cars are still block-built static scenery. Independent recognition (#13), driver view, steering articulation and phone frame timing on physical devices remain open.

### Reference photos

Each model was checked side by side against a freely licensed Wikimedia Commons photo. The photos are not bundled in the game. They appear, with credit, only in the review sheets under `docs/review/vehicles-7/ref-*.jpg`. Those sheets are derivatives shared under CC BY-SA 4.0.

Details taken from the photos:
- Front plates sit low on the bumper, below the grille.
- Swift-class: wide black hexagonal grille and fog-lamp pockets.
- Dzire-class: chrome-framed grille with fog lamps.
- WagonR-class: tall D-pillar tail lamps.
- Alto K10-class: wide black bumper grille.
- Creta-class: large chrome-framed dark grille, slim DRLs above the lamps and a full-width tail bar.
- Activa-class: red piping on the floor mat.
- Shine-class: red and grey sweeps.
- Splendor-class: blue and red tank stripes.
- Classic-class: plain cream tank panel.

Traffic paints lean toward the common colours on Hyderabad roads: white, silver and grey cars, black Splendors, bronze or grey Jupiters and maroon Classics. Badges, names and lettering in the photos were deliberately not reproduced.

| Vehicle | Commons file | Author | Licence |
| --- | --- | --- | --- |
| Auto, front | [Auto rickshaw at Hyatt Hyderabad Gachibowli.jpg](https://commons.wikimedia.org/wiki/File:Auto_rickshaw_at_Hyatt_Hyderabad_Gachibowli.jpg) | Wasiul Bahar | CC BY-SA 4.0 |
| CNG auto, rear | [Auto rickshaw at Hyderabad.jpg](https://commons.wikimedia.org/wiki/File:Auto_rickshaw_at_Hyderabad.jpg) | Wasiul Bahar | CC BY-SA 4.0 |
| Metro Express bus | [TSRTC's Metro Express bus.JPG](https://commons.wikimedia.org/wiki/File:TSRTC's_Metro_Express_bus.JPG) | LOVEofZ | CC BY-SA 4.0 |
| Metro Express livery | [TSRTC Metro Express bus RHS.png](https://commons.wikimedia.org/wiki/File:TSRTC_Metro_Express_bus_RHS.png) | LOVEofZ | CC BY-SA 4.0 |
| Swift-class | [2019 Suzuki Swift Attitude Dualjet 1.2 Front.jpg](https://commons.wikimedia.org/wiki/File:2019_Suzuki_Swift_Attitude_Dualjet_1.2_Front.jpg) | Vauxford | CC BY-SA 4.0 |
| Dzire-class | [Maruti Suzuki Dzire VXi VVT (front).JPG](https://commons.wikimedia.org/wiki/File:Maruti_Suzuki_Dzire_VXi_VVT_(front).JPG) | Biswarup Ganguly | CC BY 3.0 |
| WagonR-class | [Maruti Wagon R 2019 (rear).png](https://commons.wikimedia.org/wiki/File:Maruti_Wagon_R_2019_(rear).png) | Agratsa | CC BY-SA 4.0 |
| Alto K10-class | [Maruti Suzuki Alto K10 - front.jpg](https://commons.wikimedia.org/wiki/File:Maruti_Suzuki_Alto_K10_-_front.jpg) | Vis M | CC BY-SA 4.0 |
| Creta-class | [2021 Hyundai Creta SX(O) CRDi (India) front view.jpg](https://commons.wikimedia.org/wiki/File:2021_Hyundai_Creta_SX(O)_CRDi_(India)_front_view.jpg) | Dairokkan9 | CC BY-SA 4.0 |
| Creta-class, rear | [2021 Hyundai Creta SX(O) CRDi (India) rear view.jpg](https://commons.wikimedia.org/wiki/File:2021_Hyundai_Creta_SX(O)_CRDi_(India)_rear_view.jpg) | Dairokkan9 | CC BY-SA 4.0 |
| Activa-class | [Honda Activa 6G.jpg](https://commons.wikimedia.org/wiki/File:Honda_Activa_6G.jpg) | Alka | CC BY-SA 4.0 |
| Shine-class | [Honda Shine.JPG](https://commons.wikimedia.org/wiki/File:Honda_Shine.JPG) | Perumalnadar | CC0 |
| Splendor-class | [Hero Splendor Plus i3s and IBS 2018.jpg](https://commons.wikimedia.org/wiki/File:Hero_Splendor_Plus_i3s_and_IBS_2018.jpg) | Sonachalam 2k Ramalingame | CC BY-SA 4.0 |
| Jupiter-class | [TVS Jupiter Scooter.jpg](https://commons.wikimedia.org/wiki/File:TVS_Jupiter_Scooter.jpg) | SnapMeUp | CC BY 4.0 |
| Classic 350-class | [Royal Enfield Classic 350 SideView.JPG](https://commons.wikimedia.org/wiki/File:Royal_Enfield_Classic_350_SideView.JPG) | Tirthrajnbarot | CC BY-SA 3.0 |
| Baleno-class | [2022 Maruti Suzuki Baleno Alpha (India) front view.jpg](https://commons.wikimedia.org/wiki/File:2022_Maruti_Suzuki_Baleno_Alpha_(India)_front_view.jpg) | Milind Kwatra | CC BY 3.0 |
| Baleno-class, rear | [2022 Maruti Suzuki Baleno Alpha (India) rear view.jpg](https://commons.wikimedia.org/wiki/File:2022_Maruti_Suzuki_Baleno_Alpha_(India)_rear_view.jpg) | DriveSpark | CC BY 3.0 |
| Nexon-class | [2023 Tata Nexon XZA+ front view.jpg](https://commons.wikimedia.org/wiki/File:2023_Tata_Nexon_XZA+_front_view.jpg) | Dairokkan9 | CC BY-SA 4.0 |
| Nexon-class, rear | [2023 Tata Nexon XZA+ rear view.jpg](https://commons.wikimedia.org/wiki/File:2023_Tata_Nexon_XZA+_rear_view.jpg) | Dairokkan9 | CC BY-SA 4.0 |
| Pulsar-class | [Bajaj Pulsar 180 2010 model.jpg](https://commons.wikimedia.org/wiki/File:Bajaj_Pulsar_180_2010_model.jpg) | Ritinkar Malakar | CC BY-SA 4.0 |
| Pulsar-class, front | [Black Bajaj Pulsar 200.jpg](https://commons.wikimedia.org/wiki/File:Black_Bajaj_Pulsar_200.jpg) | Kiran from India | CC BY 2.0 |

## Wheel roll and steering · #163

`rollWheels(g,dist,steer)` moves the wheels of every vehicle: the player in both drive modes, mapped-street traffic, highway traffic and the ambulance.
- **Roll:** each wheel turns by the distance actually moved divided by its own radius, which is its hub height at rest. A 0.5 m bus wheel therefore turns more slowly than a 0.27 m auto wheel. Reversing turns the wheels backwards, and parked wheels stay still.
- **Steering:** front wheels (local −z) yaw with the player's steering input. For AI vehicles and the ambulance, the angle comes from yaw rate × wheelbase ÷ distance.
- **Steering lock:** 0.55 rad for cars and autos, 0.3 rad for the long bus, which limits clipping into its flat sides, and 0.25 rad for two-wheelers. Shine-, Splendor- and Pulsar-class forks turn the whole front end (see below).
- **Ambulance wheels:** they are now separate instanced groups. `node tools/wheels.cjs` checks every class, live traffic, the player and the ambulance.

## Baleno, Nexon, Pulsar and wheel detail · #7

Garage slots 13–15 and traffic types 16–18 add three of the most common newer vehicles on Hyderabad roads. Details are taken from the reference photos listed above, with no badges or lettering:
- **Baleno-class:** wide black grille under a chrome wing bar that runs into the lamps, three-dot LED signature, fog-lamp pockets, sloping roof with a spoiler, and dual-tone alloys.
- **Nexon-class:** slim top DRL over a black band, main lamps low in the bumper, dark floating roof, silver sill line, black cladding and skid plates, Y-shaped tail lamps joined by a bar, red front calipers, and diamond-cut alloys.
- **Pulsar 150-class:** bikini fairing with twin pilot lamps, tank shrouds, split seat and grab rails, black alloys, a 260 mm front disc and an upswept silencer.

Car wheels are now a tyre ring around each class's wheel face:
- Swift-, Baleno-, Creta- and Nexon-class cars have alloys.
- The WagonR-class has a slotted steel cover, and the Alto-class a black steel wheel with a cap.
- Front discs and rear drums turn with the wheel. The calipers sit on a counter-rotating knuckle, so they turn with the steered wheel but never spin.
- Each wheel stays within five materials.

The Pulsar- and Classic-class bikes carry front discs. Traffic now mixes 8 two-wheelers, 5 autos, 2 buses and 5 cars per 20 vehicles. Its EV slot is now a Nexon-class, matching how common the Nexon EV is.

## Fork steering and rider contact · #7

Commuter motorcycles now steer like the real thing. The Shine-, Splendor- and Pulsar-class specs carry `fork:true`.
- **Front end:** `forkSteer` hangs the fork, mudguard, headlamp or fairing, handlebar, mirrors, indicators, front brake and front wheel from a pivot on the raked head axis. The axis passes through the front axle, so the contact patch stays put while the handlebar swings about 7.6 cm at full lock.
- **Hands:** the rider's hands ride on the handlebar. Each forearm is a single cylinder re-aimed every frame from the fixed elbow to the moving grip, so the hands never leave the grips. Scooters and the Classic-class keep their fixed front ends.
- **Cost:** per 20-vehicle fleet, draw calls rise from 575 to 610, and triangles are unchanged at 172,120.

`node tools/rider-contact.cjs` checks:
- Hands on grips at rest and at ±lock, for both traffic and player riders.
- Feet on the pegs and hips on the seat.
- The fork turning about the axle.
- Calipers holding still while a wheel rolls straight or steered.
- 720 live hand checks in Kachiguda traffic.

![Before and after at full lock](docs/review/vehicles-7/fork-caliper-lock.jpg)
