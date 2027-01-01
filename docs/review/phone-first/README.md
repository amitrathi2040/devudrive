# Phone-first driving HUD

## Live baseline

Captured 2027-01-01 in Chrome touch emulation at Kacheguda Railway Station, with Explore open and the vehicle stopped. The live `index.html` matched `f19479b9f4531f26365e4e6100fc3d53cba1e587`. Both orientations were checked at 320×568 / 568×320 and 430×739 / 739×430 CSS pixels.

All four views showed: the street-name card, Walk, Map, the ⋯ controls button, the steering wheel, Brake, Cruise, Drive, Restart, and map attribution. The mini-map added the player/heading marker, street and stop labels, railway legend, compass, scale, distance and expand control. The large dual-dial cluster showed speed, RPM, gear, fuel, odometer and trip distance. No route cue appeared in free Explore. The smallest portrait screen wrapped ⋯ and Restart onto extra rows; in both landscape views the cluster sat over the car and road.

| View | Live before | Redesigned |
| --- | --- | --- |
| Small portrait | ![Live small portrait](before-small-portrait.jpg) | ![Compact small portrait](after-small-portrait.jpg) |
| Small landscape | ![Live small landscape](before-small-landscape.jpg) | ![Compact small landscape](after-small-landscape.jpg) |
| Large portrait | ![Live large portrait](before-large-portrait.jpg) | ![Compact large portrait](after-large-portrait.jpg) |
| Large landscape | ![Live large landscape](before-large-landscape.jpg) | ![Compact large landscape](after-large-landscape.jpg) |
| Desktop | ![Live desktop](before-desktop.jpg) | ![Desktop retains its street card, map, cluster and shortcuts](after-desktop.jpg) |

## Design decisions

- [Apple's game controls guidance](https://developer.apple.com/design/human-interface-guidelines/game-controls) recommends left-side movement, distinct press states, and at least 44×44 pt for frequent controls. Keyboard players get tactile controls without taking up display space; phone players get an explicit left-thumb wheel and right-thumb pedals instead.
- [Gameloft's Asphalt Legends](https://play.google.com/store/apps/details?id=com.gameloft.android.ANMP.GloftA9HM) offers a simpler touch scheme separately from manual driving. [Devu Drive's hands-on Ride Hyderabad comparison](https://github.com/amitrathi2040/devudrive/issues/78#issuecomment-8252065814) observed phone actions behind one menu and a turn-by-turn countdown. Devu keeps manual steering for practice, adopts one menu, and shows a numeric speed and a text turn/distance cue rather than a second map over the road. Landscape gives more lateral visibility; portrait remains playable without forcing rotation.
- When stopped in Explore, Walk appears; Get in and parked-vehicle feedback remain available on foot. The menu pauses the ride and holds the maps, camera, vehicle, cruise, gears, trip/odometer, repair when needed, settings and tips. Collision notifications and opted-in captions remain contextual.

![Opened phone menu with maps, camera, and trip information](after-menu-landscape.jpg)

![Learn shows the next turn and distance near the speed readout; Test my memory removes it](after-learn-landscape.jpg)

No reference game content was copied. Images use the public in-game station and market example, not private pins or device data. Browser emulation is not a physical-device or geographic-accuracy check. See [#150](https://github.com/amitrathi2040/devudrive/issues/150) for iPhone and Android verification.
