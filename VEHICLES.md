# Commuter model references · #7 / #8

## Featured Hyderabad rides · #275

**Status: licensed models integrated for two rides; release held for the owner's
recognition check (#150).** The procedural-only comparison was rejected by the
owner as unlike real vehicles.

### Licensed models in gameplay

| Slot | Ride | Source | Generation evidence |
| --- | --- | --- | --- |
| 0 | Maruti Suzuki Swift | "Swift 2024" by @ShreyanshChaurasia_13, CC BY 4.0 | Fourth generation (2024): rear door handles on the doors (the third generation hid them in the C-pillar), Suzuki badge on the bonnet above a wide honeycomb grille, C-shaped tail lamps. Trim unverified. |
| 6 | TVS Jupiter Grande | Photogrammetry scan "TVS Jupiter Grande Scooter" by Shyam Barange, CC BY 4.0, published 24 October 2019 | Grande variant: handlebar-mounted headlamp, front disc, chrome trims. Published October 2019, so no later than the 2019 model year; exact year unverified. |

- **Loading:** `selectedVehicle()` still builds the procedural ride first. `dressVehicle()` loads the GLB for the player's own ride on demand. When it loads, the procedural body and wheels are hidden and the rider and TG plates stay. If the file or loader fails, the procedural ride simply remains. Traffic is unchanged, so phone performance only pays for the one ride.
- **Wheels and lights:** the wheels are separate nodes about their axles, so `rollWheels` rolls and steers them. The lamp, brake and indicator materials are moved onto thin lenses raycast onto each model's own lamps, so headlights, brake lights and indicators keep working.
- **Saved IDs:** slots 0 and 6 keep their saved IDs; only their names change.
- **Paint:** texture models keep their original finish, so body paint applies to procedural rides only.
- **Preparation:** `tools/prepare-scan.py` levels and aligns each model, scales it uniformly to the published overall length and splits its wheels. It also paints over real registration plates, the Swift's "SWIFT" novelty plates and the Suzuki and TVS badges.
  - Swift: 3.86 m long. Its wheelbase measures 2.489 m against the published 2.45 m (+1.6%).
  - Jupiter: 1.834 m long. Its wheelbase measures 1.318 m against the published 1.275 m (+3.4%), within scan tolerance.
  - The scan keeps some rough texture at the tyre contact patches, and its side stand is down.

Reproduce the prepared files:

```
python3 tools/prepare-scan.py public/models/swift.glb public/models/swift-gen4.glb --length 3.86 --radii .311,.311 --no-ground --track 1.52 --wheel-width .2 --reverse --mask=-.33,.33,.47,.63,-2.1,-1.55,28,29,32 --mask=-.09,.09,.87,.965,-2.1,-1.5,185,10,23 --mask=-.3,.33,.83,.99,1.5,2.1,185,10,23 --mask=-.07,.09,1.025,1.13,1.5,2.1,185,10,23 --mask=-.1,.13,.745,.825,1.5,2.1,185,10,23
python3 tools/prepare-scan.py jupiter-src.glb public/models/jupiter-grande.glb --length 1.834 --radii .233,.217 --mask=-.18,.18,.826,.866,-.95,-.55 --mask=-.05,.05,.92,.95,-.95,-.55,26,44,82 --mask=-.11,.11,.442,.537,.8,1.0
```

The Jupiter source is the Objaverse copy of the Sketchfab model (`glbs/000-036/ec06d06938f24660bb244712ac82f1ad.glb`, SHA-256 `e41c7a19…92fd`).

### Rejected candidates

- **Ola S1-family (`ola.glb`):** its single-sided front suspension arm identifies a first-generation S1 or S1 Pro. However, it has wire-spoked wheels where the real scooter has 12-inch alloys, and its tyres are about 13% undersized for its wheelbase. It stays in `public/model-review.html` only, and the Ather-class EV scooter stays procedural.
- **Honda Activa:** no faithful, reusable model was found. The earlier "activa" mesh lacked the detail to establish the model and generation. The Activa ride stays procedural.
- **Indian EV cars:**
  - An "MG Comet" candidate is a Wuling Air/Mini EV body.
  - A 2022 Hyundai Kona is the petrol facelift, which wasn't sold in India.
  - A Punch EV file is an unlicensed adaptation.

  None is used; the Nexon EV-class ride stays procedural. A petrol model must never be relabelled as an EV.
- **Dzire:** no licensed fourth-generation Dzire was found. Slot 4 stays procedural.

`public/model-review.html` remains the interactive candidate preview. `node tools/vehicle-models.cjs` checks:
- the licensed rides load, with separate rolling and steering wheels
- lamps, brake lights and indicators sit front and rear, and the plates stay
- the Jupiter rider stays on the seat, and both rides match their published lengths
- both rides drive with night headlights and keep their saved IDs
- missing files fall back to the procedural rides

The garage opens on **Hyderabad favourites**. It lists the licensed **Maruti Suzuki Swift** (fourth generation) and
**TVS Jupiter Grande**, then one petrol and one EV ride per category:
- **Maruti Suzuki Dzire ZXi+**, fourth generation, introduced in November 2024.
- **Tata Nexon EV Creative 45**.
- **Honda Activa 110 H-Smart**, the 2025 update.
- **Ather 450X Gen 3.1, 3.7 kWh**.

The live preview caption shows each ride's reference:
- Procedural rides show their measured dimensions.
- Licensed models show their credit.

The Cars, Scooters, Motorbikes and Bicycle families keep every other ride.
Garage IDs, saved choices and the new-player default (slot 0, now the licensed
Swift) are unchanged.

### Popularity evidence and limits

Research date: 1 January 2027. The [September 2026 scooter sales report
(TOI Auto)](https://auto.timesofindia.com/news/bikes/top-10-scooters-in-india-which-models-sold-the-most-in-september-2026/articleshow/135228120.cms)
ranks Honda Activa first nationally, ahead of TVS Jupiter and Suzuki Access.
Activa-family sales do not establish a separate Activa 110 ranking.
[Autocar India's FY2026 ranking](https://www.autocarindia.com/car-news/top-10-bestselling-cars-in-fy2026-sedan-in-pole-position-439450)
places Dzire first nationally at 229,130 units (April 2025-March 2026), followed
by Nexon and Creta. These are different reporting periods, not a combined
real-time popularity index.

We could not verify a Hyderabad **model-level** registration ranking. National
wholesales are a familiarity proxy, not city registrations or the vehicles
already on the road. These choices must not be advertised as Hyderabad's
proven top sellers. Suzuki Access is a sensible next scooter reference, but is
not added by this focused change. Sources were researched through indexed
excerpts; direct external page downloads were unavailable in this environment.

### Specific reference and geometry

| Ride reference | Published dimensions (mm) | Wheelbase / seat (mm) | Tyres |
| --- | --- | --- | --- |
| [Honda Activa 110 H-Smart, 2025 update](https://www.honda2wheelersindia.com/_site_honda2wheelersindia/scooter/activa110) | 1833 × 677 × 1165 | 1260 / 764 | Front 90/90-12; rear 90/100-10 |
| [Maruti Suzuki Dzire ZXi+, fourth generation](https://www.marutisuzuki.com/content/dam/msil/arena/in/en/assets/cars/dzire/documents/Dzire-Product-Brochure.pdf) | 3995 × 1735 × 1525 | 2450 / n/a | 185/65 R15, dual-tone alloys |
| [Ather 450X Gen 3.1, 3.7 kWh (2023)](https://assets.atherenergy.com/ather450x-gen3_1-specifications.pdf) | 1837 × 734 × 1250 (with mirrors) | 1295 / 780 | Front 90/90-12; rear 100/80-12 |
| [Tata Nexon EV Creative 45, facelift](https://prod-ev.tatamotors.com/nexon/ev/specifications.html) | 3995 × 1802 × 1625 | 2498 / n/a | 215/60 R16 alloys |

The Activa keeps the measured step-through floor, single 692 mm bench, unequal
12/10-inch wheels and rider contacts. Its H-Smart reference adds a polygonal
handlebar LED headlamp, position lights, apron chrome, side-panel trim,
alloy-style wheels and a digital instrument face. The family and electric
scooters do not inherit H-Smart details. The Ather instead has its own angular
apron with a low-mounted LED headlamp, instrument display, exposed drive/belt
housing, green side accents and 200/190 mm front/rear discs. Its reference is
the documented 2023 Gen 3.1, not an unverified latest-year specification.

The Dzire no longer uses the old oval grille or older swept lamp clusters.
The [current-generation exterior description](https://auto.hindustantimes.com/auto/cars/planning-to-buy-maruti-suzuki-dzires-zxi-variant-here-are-what-you-will-get-41731994940963.html)
anchors the seven horizontal grille slats, chrome lamp-to-lamp strip, flat
LED headlamps, Y-shaped rear signatures, boot lip and shark-fin antenna.
[ZXi+ trim references](https://www.autocarindia.com/auto-features-amp/new-maruti-dzire-variant-wise-features-trims-and-prices-explained-433515)
add the sunroof, LED fog lamps and dual-tone alloys. The tyre mesh now has a
310.75 mm unloaded radius, 185 mm section width and 381 mm rim diameter.
The city-cab mesh shares this sedan body; that is not a claim that Hyderabad
taxis use the ZXi+ trim.

The four-wheeler EV no longer renders as a petrol Swift hatch. It uses the
Nexon SUV silhouette with the [Creative 45 reference](https://ev.tata.cars/nexon/ev/price.html),
connected digital DRL, body-colour upper nose, EV trim, measured 215/60 R16
tyres and 406.4 mm rims. ICE and EV shell caches are separate so selecting
one cannot reuse the other's dimensions. Both EV choices keep the existing
single-speed powertrain, synthesized electric audio and fictional green
registrations. The EVs are deliberately selected reference examples; no
Hyderabad or national **model-level EV sales ranking** has been verified.

The following limitations refer to the procedural gameplay meshes, not the
separately credited third-party preview assets above.

Published body dimensions exclude the rider and may exclude mirrors, antenna
and number plates. Contours, lamp internals, panel seams and interior surfaces
are still inferred original geometry. There are no manufacturer assets,
logos, photographs or copied textures. This is a specification-anchored,
recognizable approximation, **not a verified ditto/photorealistic replica**.
The owner rejected its visual resemblance. Exact recognition remains an
independent human reference-review task.

Run `node tools/vehicle-models.cjs` with Chrome and the three packages named in
the script. `--capture --baseline SHA` creates matching front/side/rear sheets
with make/model labels hidden, plus desktop and 390 px touch selection views
under `docs/review/vehicles-275/`. Checks measure rendered tyres and axle
spacing, exercise real selection and saved legacy IDs, and verify mapped
switching, wheel motion, rider seating and night headlights. They do not
prove visual identity or physical-device performance.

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
| 0 | Swift-class hatch | 3860 × 1735 × 1520 | 2450 | [CarDekho](https://www.cardekho.com/maruti/swift/specs) |
| 1 | WagonR-class tallboy | 3655 × 1620 × 1675 | 2435 | [CarDekho](https://www.cardekho.com/maruti/wagon-r/specs) |
| 2 | Creta-class compact SUV | 4330 × 1790 × 1635 | 2610 | [CarDekho](https://www.cardekho.com/hyundai/creta/specs) |
| 3 | Alto-class mini | 3530 × 1490 × 1520 | 2380 | [CarDekho](https://www.cardekho.com/maruti/alto-k10/specs) |
| 4, 13 | Fourth-generation Dzire / city cab (white) | 3995 × 1735 × 1525 | 2450 | [Maruti Suzuki](https://www.marutisuzuki.com/content/dam/msil/arena/in/en/assets/cars/dzire/documents/Dzire-Product-Brochure.pdf) |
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
- Dzire-class: this older-photo treatment is superseded by the fourth-generation reference in #275 above.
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
