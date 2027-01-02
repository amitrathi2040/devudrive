# Devu Drive

**Vehicle fidelity (#275) is release-held for the owner's recognition check.** The
Maruti Suzuki Swift (fourth generation) and TVS Jupiter Grande rides now use
licensed CC BY artist models, falling back to the original procedural models if
a file can't load. No faithful, reusable Honda Activa or Indian EV-car model has
been found, so those rides stay procedural. See [VEHICLES.md](VEHICLES.md).

[**Play Devu Drive**](https://calm-meadow-00b30ae00.3.azurestaticapps.net/) · [Release notes](https://github.com/amitrathi2040/devudrive/releases) · [Roadmap](https://github.com/amitrathi2040/devudrive/issues/2) · [Report a problem](https://github.com/amitrathi2040/devudrive/issues/new/choose) · [Builds and deployments](https://github.com/amitrathi2040/devudrive/actions/workflows/site.yml)

![Checks and hosting](https://github.com/amitrathi2040/devudrive/actions/workflows/site.yml/badge.svg?branch=main)

Explore Hyderabad streets at road level, learn a short journey with directions, then see which turns you remember. Devu Drive runs in a browser on a laptop, tablet or phone with WebGL and internet access. No account or installation required.

## Start playing

- **Start ride** starts an exploration near Kacheguda Railway Station. Turn onto a side street, park, get out or change vehicles. No destination required. **Home** returns to the start screen; during a guided ride on a phone it is in **⋯**.
- **Garage** is a live colour lab. Browse Hyderabad favourites, Cars, Scooters, Motorbikes or Bicycle, choose a ride and try named paint swatches. Turn the preview with the curved arrows. Your model and paint save automatically; **Go explore** uses them on the mapped streets.
- **Route practice** expands a small journey planner on home. Pick a destination and Learn, Memory or Explore, then use **Start ride**. It is separate from open-ended exploration.
- **Choose map → Hyderabad** offers eight preset drives. Choose Learn, Test my memory, or Explore. The longest goes to Jagdish Market in Abids. The short rides are the easiest starting point.
- **Plan my own** accepts map taps or a place search. Use the star beside a location to save it. Saving Home with School or Grocery adds a shortcut on this browser. When the car planner offers an alternate, compare it in Parent review before you start practicing.
- The duplicate **160 missions** and fictional **Free drive** home entries have been removed. Existing academy progress remains saved in this browser.
- Saved places reappear as named markers in nearby 3D streets, the map and the expanded street details when you resume exploration. They stay on this browser and are hidden during Memory runs. A saved name does not reconstruct the building's facade; markers explicitly say its appearance is unverified.

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move and steer | ↑ / ↓ / ← / → | Pedals and steering control |
| Honk / ring bell | H | Horn / Bell |
| Check your location | M or Esc | Map |
| Walk or get back in during exploration | F | Walk / Get in |
| Switch vehicle at rest | V | Vehicle selector |
| Camera / look around | C / Q / E | View selector / left and right |
| Manual shift | Shift + ↑ or ↓ | + / − |
| Repair in place on a computer | R (G also works) | No vehicle damage on phones |
| Enlarge the street map / resume | Enter on map / Esc | Maximize icon / Back to ride |
| Skip the current crash scene | K | Skip |

**Always skip** skips this scene and future crash scenes in this browser. Turn **Skip crash scenes** off in Settings (on a phone, **⋯ → Settings & tips**) to see them again. On computers, skipping keeps damage; press R to repair. Academy reverse is B. If blocked, **⋯ → Back to road** (U) returns to a nearby clear spot.

In Learn, the arrow and countdown on the mini-map show the next manoeuvre. The distance below the map is the remaining route. Tap a road on the expanded map to inspect it. Memory hides directions.

Use Settings for collision dialogue (off by default), navigation voice, sound, graphics and touch controls. Turn on **Three-step repair game** there if you want the workshop instead of one-tap repairs. Drag the instruments to move them. In automatic, brake to a stop and press down again to reverse.

Use the **Time of day** switch on the live home or garage preview to choose Sunshine or Moonlight. The switch is labeled **Night mode** for assistive technology. During mapped rides, open **⋯ → Night mode** to switch without restarting. The choice is saved in this browser. Night uses automatic headlights and ambient lighting so roads, people and signs remain visible, including with high-resolution graphics off. Headlights stay with the parked vehicle while you walk. Legacy academy night missions remain at night regardless of the setting; rain and fog still apply. This is a visibility-friendly simulation, not real-world night-driving training.

In mapped drives, drivers ahead can ease left on a clear straight stretch. Commuter riders glance back and nearby pedestrians turn toward a horn or bell, even with sound muted. An impatient driver may beep back and briefly narrow the passing gap. Stay behind and give them space. Repeated honking does not force a gap or override traffic signals. Turn off **Road rage · impatient drivers** in Settings or the phone ride menu for only courteous responses.

On phones, hold **Horn / Bell** directly above the steering wheel while driving; no menu is needed. Only steering, pedals and the horn stay in the driving area. Vehicle, camera, cruise and other optional actions remain in **⋯**. **R no longer restarts mapped rides**; use **⋯ → Restart** on a phone or **Restart** on larger screens. On computers, **R** repairs in place; academy and free-drive **B** selects reverse.

Simulated buses use roads at least 7 m wide and avoid turns below a 10 m radius; other vehicles retain their own width clearance. Explicit bus prohibitions are respected when present in map data. Estimated widths and simulated traffic do not establish actual bus access.

## What is real?

The route and building geometry comes from maps. A footprint does not identify the real facade, entrance, colour or inventory of a building. Landmark studies and generic geometry are **not a photographic reconstruction**. Traffic and pedestrians are simulated. Use [the area-wide data issue](https://github.com/amitrathi2040/devudrive/issues/22) to follow coverage and the [recognition benchmark kit](docs/recognition-benchmark.md) for visual validation. The [benchmark issue](https://github.com/amitrathi2040/devudrive/issues/13) stays open until an owner-led test passes with reviewed real photos.

## Run locally

The local game uses `public/index.html` and `public/kachiguda.json`. Run `node preview.cjs` and open http://127.0.0.1:4387 for a live preview. Keep both files together and serve over HTTP. No JS build step is required.

Run `node tools/check.cjs` to check script syntax and map structure. Open the preview, start Explore Kachiguda, press M, tap a street and resume. Check that you return to the same position. For a guided test, try a short route in both directions. Browser checks are separate from the automated file checks.

CI also runs the offline Python regressions before production deployment. On Python 3.11, run:

```sh
python -m pip install -r tools/requirements-ci-regression.txt
python -m unittest discover -s tools -p '*test*.py'
```

The tests cover data processing, including synthetic road access and direction, geometry, privacy filtering, and evidence fixtures. They do not validate driving feel or real-world recognition; those remain separate under [gameplay #182](https://github.com/amitrathi2040/devudrive/issues/182) and [recognition #13](https://github.com/amitrathi2040/devudrive/issues/13).

### Install and ride offline

Open Devu Drive online first. On Chrome, open **Controls** and choose **Install Devu Drive** when available; on iOS Safari use **Share → Add to Home Screen**. Open the installed app online and wait until **Controls** shows **Offline ride ready**. Afterward, the local ride and its street data work offline. Live basemap tiles, city search, online routing, and reports still need a connection. When **Update available** appears in the menu, choose **Reload** when you're ready; the game won't interrupt a ride.

With Chrome and `playwright-core` installed, run `node tools/pwa.cjs` to rehearse installability, offline play and updates on a fresh localhost origin. `--capture --baseline SHA` also writes comparison screenshots under `docs/review/pwa/`. The online warm-up needs jsDelivr. The hot-reload server (`node preview.cjs`) intentionally does not register a worker.

With Chrome and `playwright-core` installed, run `node tools/night-driving.cjs` for desktop and Pixel 7 emulation checks. `--capture` saves review screenshots; add `--baseline SHA` to capture matching daytime views from an earlier revision. `--offline` uses installed `three@0.160.0` and `maplibre-gl@5.6.2` with an empty external tile source, while rendering the checked-in Kachiguda map normally. With those same dependencies, `node tools/menu-garage.cjs` checks desktop, phone, landscape and reduced-motion home/garage flows without external services. `--capture --baseline SHA` saves before/after home and garage images.

`node tools/resume-play.cjs` checks dismount/remount, saved-place reload and live bus width eligibility on desktop and Pixel 7 using those same installed CDN versions without external requests. Use `--capture` for review images or `--capture --baseline SHA` to reproduce the original rider/landmark bugs. `node tools/rider-contact.cjs --offline` checks that the separated rider still follows the bike's grips, seat and pegs.

### CI security and dependencies

CodeQL scans JavaScript and Python in one workflow run with two jobs on code changes in PRs targeting `main` and pushes to `main`. It does not run on a schedule or gate the Azure deployment. Keep CodeQL default setup off while this workflow is in use to avoid duplicate scans. Dependency review is not enabled: GitHub's dependency graph API was unavailable for this repository when checked. Confirm the dependency graph is enabled before adding a PR dependency-review job.

Dependabot checks GitHub Actions and the Python manifests under `tools/` weekly, with version updates grouped by ecosystem. For a local coverage dependency check, install `python -m pip install -r tools/requirements-ci-coverage.txt` on Python 3.11 and run `python -m pip check`, `python tools/commons_test.py`, and `python tools/overture_places_test.py`. The scheduled neighborhood report separately uses live Overture and Wikimedia sources.

## Neighborhood coverage

The map is built from [OpenStreetMap relation 7866628](https://www.openstreetmap.org/relation/7866628), the mapped Ward 80 Kachiguda boundary. The extract includes a margin and extends west to Abids. These counts describe the snapshot, not the number of real buildings in the area.

| Scope | Building outlines | Road records | Places |
| --- | ---: | ---: | ---: |
| Inside or intersecting Ward 80¹ | 2,707 | 421 | 49 |
| Entire playable extract | 11,812 | 1,893 | 303 |

¹ Buildings use an interior point, roads use their intersection with the ward and places use their mapped coordinates. Inside the ward only 1 building has height or floor data, none have a mapped façade colour and only 2 road records give width. Street-facing signs use the name on the building or a place uniquely contained in its footprint. Entrance position, colours, missing heights, kerbs and dividers are estimates. Most road widths are class estimates; in the station-side neighbourhood, minor lanes are narrowed to fit mapped building footprints ([#22](docs/neighbourhoods.md)). Gate locations are mapped; closure is simulated. Gates tagged `access=yes` or `permissive` stay open, and other gates are closed ([#138](docs/review/138-gates/README.md)).

Run `python3 tools/kachiguda.py` with Python 3.11 and Shapely 2.1+ to rebuild. `--relation` and `--output` allow a separate Hyderabad-area candidate. The JSON uses decimetres east and south of `origin`, with OSM IDs, timestamp, road width sources, ward polygons and `coverage.cells` (200 m grid). Road and pedestrian-way rows keep `access`, `foot`, `bicycle`, `inline_skates`, `vehicle`, `layer`, `level`, `bridge` and `tunnel` tags; local walking routes skip pedestrian ways without them and join different layers or levels only at a way end. See [street checks](docs/street-check.md) for repeatable comparisons. Data © OpenStreetMap contributors, ODbL 1.0.

Station approach photo: [Tushar0034](https://commons.wikimedia.org/wiki/File:In_front_of_Kacheguda_Station,_Sep_2026.jpg); Abids area: [Adbh266](https://commons.wikimedia.org/wiki/File:Abids_MPM_shopping_mall.jpg), both [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). The two-wheelers are original approximations inspired by Indian-market vehicles, not manufacturer models.

## Hosting

The [site workflow](.github/workflows/site.yml) checks pull requests, deploys checked `main` changes and redeploys Sundays at 08:00 India time (GitHub schedules can be delayed). It compares both public files against the release. A weekly rebuild checks for changes to the map and reports differences on [#4](https://github.com/amitrathi2040/devudrive/issues/4); updated geography goes through a PR instead of replacing the reviewed snapshot automatically. Use **Actions → Check and host Devu Drive → Run workflow** to retry on `main`.

After production verification succeeds, the workflow publishes [release notes](https://github.com/amitrathi2040/devudrive/releases) for that exact revision. Notes link the deployment and merged PRs since the previous published production release, grouped into Fixes, Improvements and Other changes using PR labels. The first release includes earlier project history. Redeploying the same revision does not create another release. See [publication and recovery](docs/release-checks.md#release-notes).

The Azure deployment token is stored as the Actions secret `AZURE_STATIC_WEB_APPS_API_TOKEN`. Never commit credentials. To roll back, revert the problematic change through a PR and verify the deployment run. Vercel is an alternative configuration, not a second active deployment.

### PR previews

Each open PR from a branch in this repository gets its own Azure Static Web Apps preview. The PR must pass `check` and `python-tests` first. Its address has the form `https://calm-meadow-00b30ae00-<PR number>.<region>.azurestaticapps.net/` and stays the same for the life of the PR. Each push replaces the preview with that PR's merged `public/` folder. The workflow checks that the preview serves the same four files as production: `index.html`, `kachiguda.json`, `sw.js` and `manifest.webmanifest`. It then posts or updates a single **Preview** comment on the PR. Reviewers, look-checks in [#150](https://github.com/amitrathi2040/devudrive/issues/150) and QA should use that address instead of commit-specific CDN links. A preview uses the production headers and registers the service worker, but its origin is separate, so it has its own installed app, saved progress and offline cache.

When a PR is closed or merged, the site workflow's `close-preview` job first rechecks that the PR is still closed, so rerunning an old close event never removes a reopened PR's preview. It then removes the environment. It then waits until the preview address returns 404 or 410 before marking the comment closed; if the preview is still being served, the job fails and the comment keeps the link. GitHub runs no `pull_request` workflows for a PR that was conflicted when it closed, and the job can also fail. To catch those cases, [Reconcile PR previews](.github/workflows/preview-reconcile.yml) runs every six hours from `main`. It also runs once when its own files change on `main`, and maintainers can start it manually. It finds every closed same-repository PR, however long ago it closed, whose preview comment still shows a live link. It then removes each environment in a separate job that shares that PR's `site-pr-<number>` concurrency group with the site workflow, rechecks that the PR is still closed, and marks the comment closed in the same way. A reopened PR's preview upload therefore cannot interleave with removal, and one failure does not stop the others. Scheduled runs have no PR event, so the Azure action cannot do this itself. Reconciliation runs the action's StaticSitesClient image, pinned by digest, with a generated close event and the same deploy token. It cannot find a preview that never posted its comment; delete that in the Azure portal under **Environments**. PR preview runs are grouped per PR, so they never queue behind or displace a production deployment. PRs from forks and Dependabot never receive the deploy token, so they get no preview. The Free plan allows at most three preview environments at a time. If three PRs already have previews, deploying a fourth fails with a red `preview` check; the production deployment and other PRs are unaffected. To free a slot, close an unused PR and wait for cleanup, or delete its environment in the Azure portal under **Environments**, then rerun the failed job.

### Slack release notifications

The independent [release observer](.github/workflows/release-slack.yml) reports
production pipeline starts and the `production` job outcome to Slack for pushes,
manual releases and scheduled redeployments on `main`. It excludes PR runs and
does not mistake a failed weekly `refresh` job for a failed deployment.

The observer posts with the Slack bot's token, stored as the repository Actions
secret `RELEASE_SLACK_BOT_TOKEN` (never paste it into chat, issues, code or
logs). The channel id comes from amitrathi2040/ai-workspace's
`release-notifications.json`. If the secret is missing, the observer run fails
visibly; the deployment itself is unaffected.

Each production release gets **one** Slack card that edits itself, like
GitHub's Hubot ChatOps: `🚂 amitrathi2040 is releasing devudrive (302c0c3) to
production`, then `✅ … released … in 3m 20s` or `❌ … failed after 1m 37s`.
Below the first line are the PR title, a job checklist that updates every 15
seconds, and one button (View run, Approve or See what failed). A merge made
while another release is running shows as `⏸ queued`. If a newer merge replaces
it, it shows as skipped because that release ships it. A failed earlier job is
reported as blocked before deploying. The card reports the deployment job's
result, not the whole pipeline's, and success isn't uptime monitoring.
Notification errors fail only the observer, and uncertain Slack writes are
never retried.

The workflow is generated from amitrathi2040/ai-workspace's
`release-notifications.json` and `release_notify.py` using
`onboard_releases.py --repo amitrathi2040/devudrive --target /path/to/devudrive --apply`.
Review generated changes in a PR; do not hand-edit the embedded reporter.

- Azure Static Web Apps: publish `public` as the static output. To update the current production site after signing in with Azure CLI: `npx @azure/static-web-apps-cli deploy ./public --app-name devudrive --resource-group devudrive-rg --env production`.
- Vercel: import this GitHub repository. `vercel.json` selects the `public` directory and skips building.

## Map and privacy notes

Choose **Hyderabad** for eight one-tap routes around Kachiguda. Learn gives directions; Test my memory records the best number of correct first choices. Plan my own opens the full map. In the map planner, **Road conditions** lets you mark a pothole you have observed, set its severity and remove it after repair. Local pins expire after 30 days. Tyre contact is checked in world coordinates, including while exploring without a route. Public jolt areas never cause a physical bump. Tap a shaded area for the latest report date (India time); only active or confirmed reports from the past seven days are displayed. Missing reports do not establish that a road is clear.

Parent review lists nearby public landmark clues where map data is available. A completed Memory run may offer an optional landmark question; it does not affect the turn score. Use the [supervised route-practice checklist](docs/route-practice.md) for family feedback. Neither a landmark answer nor a turn score verifies recognition or readiness outside the game.

The preset routes use OSRM driving paths, and the six corridor landmarks use OpenStreetMap way outlines (IDs in `corridor`). Data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL](https://opendatacommons.org/licenses/odbl/1-0/). The `localRides` and `corridor` arrays in `public/index.html` contain the derived route and footprint data under ODbL. Routes are snapshots, not live directions; street appearances and heights are approximations.

Street names come from mapped road labels and routing instructions. If a road has no known name the display identifies a nearby named street separately. The signs are educational aids, not surveyed sign locations. Hyderabad also checks [Dear Gormint](https://deargormint.com/map) for recent active or confirmed jolt reports in a fixed Kachiguda-area bounding box. These are approximate area warnings, not precise potholes. The request does not send game pins or local reports.

The game requires internet access. MapLibre displays OpenFreeMap / OpenStreetMap data. OSRM receives route endpoints for driving directions. Photon receives place searches. Public demo services have capacity limits; arrange dedicated services before scaling beyond small trials. Favorites and photos stay in local browser storage and are separate for each site and browser. Use public landmarks when trying the game with others.

Three.js renders approximations of the streets and building footprints. Street traffic is simulated. Driving routes do not establish bicycle or skating access or whether a child is ready for an unsupervised journey.

The city, saved-place and navigation cards are original to Devu Drive. Image credits are in the game source. See [licensing and third-party terms](docs/licensing.md) for source and redistribution details. The project licence is awaiting an owner decision.

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md). Start with a labeled issue. Include a public intersection, the direction of travel, expected and observed behavior, and comparison evidence when you have permission to share it. Never post a child's address, school commute or private photo. Open a linked PR and record checks and known gaps.
