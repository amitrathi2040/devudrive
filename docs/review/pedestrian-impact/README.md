# #115 · Pedestrian impact response

`before-impact.jpg` and `after-impact.jpg` show the same simulated pedestrian contact near Kacheguda Railway Station. Before, the vehicle passes through without a reaction; after, it stops and the incident banner, hazard lights and emergency scene appear.

Run `node tools/crash-scene.cjs --capture-pedestrian BASE_SHA` with Chrome, `playwright-core` and the app's map libraries available to regenerate the before/after views. The regression test also verifies that a near miss does not trigger an incident, contact starts the response, the 108 route and paramedics stay clear of buildings, everyone is okay, and the scene cleans up.

The people, collision and emergency scene are simulated. Nobody is shown injured; the reassuring all-clear is intentional.
