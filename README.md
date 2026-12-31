# Devu Drive

[Play on Azure](https://calm-meadow-00b30ae00.3.azurestaticapps.net/)

`public/index.html` is the complete browser game. Run `node preview.cjs` and open http://127.0.0.1:4387 for a local preview that refreshes on save. No build step is required.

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
