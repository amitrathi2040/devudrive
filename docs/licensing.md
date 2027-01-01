# Licensing and third-party terms (#303)

The repository has **no project licence yet**. The owner will choose one; this page records the facts that choice depends on. It is a technical reading of each source's published terms, not legal advice.

A licence the owner adds will cover only **first-party code and text**. The data, photos and library code listed below keep their own terms, and the `LICENSE` file must say so.

## What the repository contains

| Part | Where | Origin | Terms | What redistribution requires |
| --- | --- | --- | --- | --- |
| Game code, UI, styles, tools, tests, docs | `public/index.html`, `public/*.js`, `tools/`, `docs/`, `.github/` | First-party | None yet, all rights reserved | Needs the owner's licence |
| Synthesized sounds (horns, bell, engine, UI) | Web Audio code in `public/index.html` | First-party; no recordings ([vehicle horns](vehicle-horns.md)) | Same as the code | Nothing extra |
| Icons, vehicle models, landmark glyphs | `public/icons/`, drawn in code | First-party approximations; no manufacturer artwork | Same as the code | Nothing extra |
| Game screenshots and recognition rehearsal frames | `docs/review/`, `public/recognition/*.jpg` | Captured from the game | First-party, but the scenes show OSM-derived geometry | Keep the OSM credit when publishing them |
| **SpotlightCard** city and saved-place cards | Adapted in `public/index.html` (see "React Bits SpotlightCard" comment) | React Bits by David Haz | **MIT + Commons Clause** | Keep the notice. The clause forbids redistributing the component itself, **including a ported version** ⚠️ |
| Kachiguda map snapshot | `public/kachiguda.json` | OpenStreetMap via `tools/kachiguda.py` | **ODbL 1.0** | Credit "© OpenStreetMap contributors". Share adapted databases under ODbL. |
| Route and footprint arrays | `localRides`, `corridor` and transit data in `public/index.html` | OSM and OSRM-derived | **ODbL 1.0** | As above |
| Overture places | Local search listings in `public/index.html` | Overture Maps (Microsoft, Meta, PinMeTo) | **CDLA-Permissive-2.0**; text shipped as `public/CDLA-Permissive-2.0.txt` | Include the licence text |
| Station textures and photos | Kacheguda station front, facade and bus station | Wikimedia Commons, deadrat 2020 | **CC BY-SA 4.0** | Credit, link the licence, note changes. Share adaptations alike. |
| Station approach photo | Commons, Tushar0034 | Wikimedia Commons | **CC BY-SA 3.0** | As above |
| Abids and Prathima Hospitals references | Commons, Adbh266 | Wikimedia Commons | **CC BY-SA 3.0** | As above (the Prathima reference uses no photo pixels) |
| Shree Shyam Baba Mandir photos | Linked only | Commons, Mouryan 2024 | CC BY-SA 4.0 | Links are not redistribution; keep the credit |

## Loaded at runtime, not stored in the repository

| Library or service | Version or endpoint | Terms | Notes |
| --- | --- | --- | --- |
| Three.js | `three@0.160.0` from jsDelivr | MIT | Keep the notice if it is ever bundled |
| MapLibre GL JS | `maplibre-gl@5.6.2` from jsDelivr | BSD-3-Clause | As above |
| React and ReactDOM | `18.3.1` UMD from jsDelivr | MIT | Used only for the optional spotlight cards; plain buttons are the fallback |
| MediaPipe Tasks Vision and gesture model | `@mediapipe/tasks-vision@0.10.22-rc.20250304`, Google model bucket | Apache-2.0 | Optional hand-gesture steering |
| OpenFreeMap tiles, Liberty style | `tiles.openfreemap.org` | OSM data under ODbL; style and schema credits | Show "OpenFreeMap · OpenMapTiles · © OpenStreetMap" (already in `#sourceNote`) |
| OSRM demo router | `router.project-osrm.org` | Demo usage policy; OSM data | Not for heavy use; routes are ODbL-derived |
| Photon search | `photon.komoot.io` | Fair-use policy; OSM data | As above |
| Dear Gormint pothole reports | `deargormint-api.azurewebsites.net` | **No published reuse terms found** | Displayed with a link; not stored. Ask the operator before caching or redistributing. |
| Fonts | System fonts only (`system-ui`, Noto Sans Telugu and similar if installed) | Device-provided | No font files are bundled |

Development-only dependencies: Python `numpy` (BSD-3-Clause), `pyarrow` (Apache-2.0), `requests` (Apache-2.0), `shapely` (BSD-3-Clause), `pillow` (MIT-CMU), and Node `playwright-core` (Apache-2.0). None of them are shipped to players.

## Findings

1. **SpotlightCard is the only blocker.** The Commons Clause allows using the component in a website, but not redistributing it "alone, in a bundle, or as a ported version". A public repository containing the adapted source arguably does that, and the clause cannot be relicensed under any open-source licence. Before a licence is applied, either replace the spotlight cards and their styling with a first-party implementation (they are optional; plain buttons already work without them) or get written permission from David Haz.
2. **Data and photos cannot take the code licence.** `kachiguda.json` and the in-page route data must stay ODbL. Commons images must stay CC BY-SA. The Overture listings keep CDLA-Permissive-2.0. The credits in the README and the game already satisfy attribution; the `LICENSE` file should point here.
3. **Nothing else needs replacing.** The runtime libraries are permissive and loaded from their publishers' CDN packages. The sounds, icons and vehicle models are first-party.

## Recommendation

**Use the MIT License for first-party code and documentation**, with an explicit carve-out:

> Copyright (c) 2026 the Devu Drive contributors. First-party code and documentation are licensed under the MIT License. Map data (`public/kachiguda.json` and the route arrays in `public/index.html`) is © OpenStreetMap contributors under ODbL 1.0. Overture listings are under CDLA-Permissive-2.0. Photos keep their Wikimedia Commons licences. See [docs/licensing.md](docs/licensing.md).

Why MIT:

- It matches the game's own dependencies (Three.js, React) and adds no obligations beyond keeping the notice, which suits a small family learning game.
- It is one-way compatible with everything above: MIT code can sit beside ODbL data and CC BY-SA photos because each keeps its own licence.
- Alternatives: **Apache-2.0** adds an explicit patent grant and requires a NOTICE file, which a one-file game hardly needs. **GPL-3.0 or MPL-2.0** would force derivatives to stay open, but would discourage reuse of the tools and make no difference to the already share-alike data. **No licence** (the status quo) keeps the repository public but leaves nobody allowed to reuse it.

The owner decision is tracked in [#150](https://github.com/amitrathi2040/devudrive/issues/150). When a licence is chosen, add `LICENSE` with the carve-out above and resolve the SpotlightCard finding in the same PR.
