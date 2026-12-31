# Devu Drive

[Play on Azure](https://calm-meadow-00b30ae00.3.azurestaticapps.net/)

`public/index.html` is the complete browser game. Run `node preview.cjs` and open http://127.0.0.1:4387 for a local preview that refreshes on save. No build step is required.

## Hosting

- Azure Static Web Apps: publish `public` as the static output. To update the current production site after signing in with Azure CLI: `npx @azure/static-web-apps-cli deploy ./public --app-name devudrive --resource-group devudrive-rg --env production`.
- Vercel: import this GitHub repository. `vercel.json` selects the `public` directory and skips building.

## Map and privacy notes

The game requires internet access. MapLibre displays OpenFreeMap / OpenStreetMap data. OSRM receives route endpoints for driving directions. Photon receives place searches. Public demo services have capacity limits; arrange dedicated services before scaling beyond small trials. Favorites and photos stay in local browser storage and are separate for each site and browser. Use public landmarks when trying the game with others.

Three.js renders approximations of the streets and building footprints. Street traffic is simulated. Driving routes do not establish bicycle or skating access or whether a child is ready for an unsupervised journey.

The city cards adapt React Bits SpotlightCard by David Haz. License and image credits are in the game source.
