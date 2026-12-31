# Devu Drive

[Play on Azure](https://calm-meadow-00b30ae00.3.azurestaticapps.net/)

The local game uses `public/index.html` and `public/kachiguda.json`. Run `node preview.cjs` and open http://127.0.0.1:4387 for a live preview. Keep both files together and serve over HTTP. No JS build step is required.

**Explore Kachiguda** starts beside the railway station without a route. Steer with the arrows or touch controls. M or Map pauses the ride and displays your position. Tap a road to check its name. Use Resume or M to return, or Rides to choose a guided lesson. The separately hosted version does not include these local changes yet.

The local map covers 78.472–78.502° E, 17.3867–17.394° N (station–Abids corridor). To regenerate the extract with Python 3.10+ and Shapely 2.1+, run `python3 tools/kachiguda.py`. The JSON includes OSM identifiers, the source timestamp and coordinate origin. Geometry uses decimetres east and south of that origin. Road width sources are recorded as width, lanes or class; most are estimates. Curb positions and dividers are inferred. Gate locations are mapped but closure is simulated. Building heights without tags, storefronts, voices and traffic are illustrative. The additional data in `kachiguda.json` is © OpenStreetMap contributors, licensed under ODbL 1.0. No verification of real-world child or cycling safety is implied.

Station approach photo: [Tushar0034](https://commons.wikimedia.org/wiki/File:In_front_of_Kacheguda_Station,_Sep_2026.jpg); Abids area: [Adbh266](https://commons.wikimedia.org/wiki/File:Abids_MPM_shopping_mall.jpg), both [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). The two-wheelers are original approximations inspired by Indian-market vehicles, not manufacturer models.

## Hosting

- Azure Static Web Apps: publish `public` as the static output. To update the current production site after signing in with Azure CLI: `npx @azure/static-web-apps-cli deploy ./public --app-name devudrive --resource-group devudrive-rg --env production`.
- Vercel: import this GitHub repository. `vercel.json` selects the `public` directory and skips building.

## Map and privacy notes

Choose **Hyderabad** for eight one-tap routes around Kachiguda. Learn gives directions; Test my memory records the best number of correct first choices. Plan my own opens the full map. In the map planner, Road conditions lets you add and remove local pothole reports. Reports expire after 30 days. No current pothole coverage is implied.

The preset routes use OSRM driving paths, and the six corridor landmarks use OpenStreetMap way outlines (IDs in `corridor`). Data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL](https://opendatacommons.org/licenses/odbl/1-0/). The `localRides` and `corridor` arrays in `public/index.html` contain the derived route and footprint data under ODbL. Routes are snapshots, not live directions; street appearances and heights are approximations.

Street names come from mapped road labels and routing instructions. If a road has no known name the display identifies a nearby named street separately. The signs are educational aids, not surveyed sign locations. Hyderabad also checks [Dear Gormint](https://deargormint.com/map) for recent active or confirmed jolt reports in a fixed Kachiguda-area bounding box. These are approximate area warnings, not precise potholes. The request does not send game pins or local reports.

The game requires internet access. MapLibre displays OpenFreeMap / OpenStreetMap data. OSRM receives route endpoints for driving directions. Photon receives place searches. Public demo services have capacity limits; arrange dedicated services before scaling beyond small trials. Favorites and photos stay in local browser storage and are separate for each site and browser. Use public landmarks when trying the game with others.

Three.js renders approximations of the streets and building footprints. Street traffic is simulated. Driving routes do not establish bicycle or skating access or whether a child is ready for an unsupervised journey.

The city cards adapt React Bits SpotlightCard by David Haz. License and image credits are in the game source.
