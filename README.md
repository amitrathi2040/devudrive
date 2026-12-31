# Devu Drive

[**Play Devu Drive**](https://calm-meadow-00b30ae00.3.azurestaticapps.net/) · [Roadmap](https://github.com/amitrathi2040/devudrive/issues/2) · [Report a problem](https://github.com/amitrathi2040/devudrive/issues/new/choose) · [Builds and deployments](https://github.com/amitrathi2040/devudrive/actions/workflows/site.yml)

![Checks and hosting](https://github.com/amitrathi2040/devudrive/actions/workflows/site.yml/badge.svg?branch=main)

Explore Hyderabad streets at road level, learn a short journey with directions, then see which turns you remember. Devu Drive runs in a browser on a laptop, tablet or phone with WebGL and internet access. No account or installation required.

## Start playing

- **Explore Kachiguda** starts near Kacheguda Railway Station. Turn onto a side street, park, get out or change vehicles. No destination required.
- **Choose map → Hyderabad** offers eight preset drives. Choose Learn, Test my memory, or Explore. The longest goes to Jagdish Market in Abids. The short rides are the easiest starting point.
- **Plan my own** accepts map taps or a place search. Use the star beside a location to save it. Saving both Home and School adds a shortcut on this browser.
- **160 missions** and **Free drive** use a fictional academy, separate from the mapped streets.

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move and steer | ↑ / ↓ / ← / → | Pedals and steering control |
| Check your location | M or Esc | Map |
| Walk or get back in during exploration | F | Walk / Get in |
| Switch vehicle at rest | V | Vehicle selector |
| Camera / look around | C / Q / E | View selector / left and right |
| Manual shift | Shift + ↑ or ↓ | + / − |
| Roadside repair when damaged | G | Repair |

Use Settings for collision dialogue (off by default), navigation voice, sound, graphics and touch controls. Drag the instruments to move them. In automatic, brake to a stop and press down again to reverse.

## What is real?

The route and building geometry comes from maps. A footprint does not identify the real facade, entrance, colour or inventory of a building. Landmark studies and generic geometry are **not a photographic reconstruction**. Traffic and pedestrians are simulated. Use [the area-wide data issue](https://github.com/amitrathi2040/devudrive/issues/22) to follow coverage and [the recognition benchmark](https://github.com/amitrathi2040/devudrive/issues/13) for visual validation. These remain open even when a build is live.

## Run locally

The local game uses `public/index.html` and `public/kachiguda.json`. Run `node preview.cjs` and open http://127.0.0.1:4387 for a live preview. Keep both files together and serve over HTTP. No JS build step is required.

Run `node tools/check.cjs` to check script syntax and map structure. Open the preview, start Explore Kachiguda, press M, tap a street and resume. Check that you return to the same position. For a guided test, try a short route in both directions. Browser checks are separate from the automated file checks.

The local map covers 78.472–78.502° E, 17.3867–17.394° N (station–Abids corridor). To regenerate the extract with Python 3.10+ and Shapely 2.1+, run `python3 tools/kachiguda.py`. The JSON includes OSM identifiers, the source timestamp and coordinate origin. Geometry uses decimetres east and south of that origin. Road width sources are recorded as width, lanes or class; most are estimates. Curb positions and dividers are inferred. Gate locations are mapped but closure is simulated. Building heights without tags, storefronts, voices and traffic are illustrative. The additional data in `kachiguda.json` is © OpenStreetMap contributors, licensed under ODbL 1.0. No verification of real-world child or cycling safety is implied.

Station approach photo: [Tushar0034](https://commons.wikimedia.org/wiki/File:In_front_of_Kacheguda_Station,_Sep_2026.jpg); Abids area: [Adbh266](https://commons.wikimedia.org/wiki/File:Abids_MPM_shopping_mall.jpg), both [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). The two-wheelers are original approximations inspired by Indian-market vehicles, not manufacturer models.

## Hosting

The [site workflow](.github/workflows/site.yml) checks pull requests, deploys checked `main` changes and redeploys Sundays at 08:00 India time (GitHub schedules can be delayed). It compares both public files against the release. A weekly rebuild checks for changes to the map and reports differences on [#4](https://github.com/amitrathi2040/devudrive/issues/4); updated geography goes through a PR instead of replacing the reviewed snapshot automatically. Use **Actions → Check and host Devu Drive → Run workflow** to retry on `main`.

The Azure deployment token is stored as the Actions secret `AZURE_STATIC_WEB_APPS_API_TOKEN`. Never commit credentials. To roll back, revert the problematic change through a PR and verify the deployment run. Vercel is an alternative configuration, not a second active deployment.

- Azure Static Web Apps: publish `public` as the static output. To update the current production site after signing in with Azure CLI: `npx @azure/static-web-apps-cli deploy ./public --app-name devudrive --resource-group devudrive-rg --env production`.
- Vercel: import this GitHub repository. `vercel.json` selects the `public` directory and skips building.

## Map and privacy notes

Choose **Hyderabad** for eight one-tap routes around Kachiguda. Learn gives directions; Test my memory records the best number of correct first choices. Plan my own opens the full map. In the map planner, Road conditions lets you add and remove local pothole reports. Reports expire after 30 days. No current pothole coverage is implied.

The preset routes use OSRM driving paths, and the six corridor landmarks use OpenStreetMap way outlines (IDs in `corridor`). Data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL](https://opendatacommons.org/licenses/odbl/1-0/). The `localRides` and `corridor` arrays in `public/index.html` contain the derived route and footprint data under ODbL. Routes are snapshots, not live directions; street appearances and heights are approximations.

Street names come from mapped road labels and routing instructions. If a road has no known name the display identifies a nearby named street separately. The signs are educational aids, not surveyed sign locations. Hyderabad also checks [Dear Gormint](https://deargormint.com/map) for recent active or confirmed jolt reports in a fixed Kachiguda-area bounding box. These are approximate area warnings, not precise potholes. The request does not send game pins or local reports.

The game requires internet access. MapLibre displays OpenFreeMap / OpenStreetMap data. OSRM receives route endpoints for driving directions. Photon receives place searches. Public demo services have capacity limits; arrange dedicated services before scaling beyond small trials. Favorites and photos stay in local browser storage and are separate for each site and browser. Use public landmarks when trying the game with others.

Three.js renders approximations of the streets and building footprints. Street traffic is simulated. Driving routes do not establish bicycle or skating access or whether a child is ready for an unsupervised journey.

The city cards adapt React Bits SpotlightCard by David Haz. License and image credits are in the game source.

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md). Start with a labeled issue. Include a public intersection, the direction of travel, expected and observed behavior, and comparison evidence when you have permission to share it. Never post a child's address, school commute or private photo. Open a linked PR and record checks and known gaps.
