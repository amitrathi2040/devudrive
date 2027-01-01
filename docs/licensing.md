# Licensing and third-party terms (#303)

The repository has **no project licence yet**. The owner will choose one; this page records the facts that choice depends on. It is a technical reading of each source's published terms, not legal advice.

Scope any future project licence to **original code and text**. Exclude third-party components, data, fonts, photos and separately licensed artwork. This inventory reflects [main on 1 January 2027](https://github.com/amitrathi2040/devudrive/tree/326956fa1bd4f3b54404a65af923fd543e40eff4), before [#310](https://github.com/amitrathi2040/devudrive/pull/310).

## What the repository contains

| Part | Where | Origin | Terms | What redistribution requires |
| --- | --- | --- | --- | --- |
| Game code, UI, styles, tools, tests, docs | `public/index.html`, `public/*.js`, `tools/`, `docs/`, `.github/` | First-party | None yet, all rights reserved | Needs the owner's licence |
| Synthesized sounds (horns, bell, engine, UI) | Web Audio code in `public/index.html` | First-party; no recordings ([vehicle horns](vehicle-horns.md)) | Same as the code | Nothing extra |
| Icons, vehicle models, landmark glyphs | `public/icons/`, drawn in code | First-party approximations; no manufacturer artwork | Same as the code | Nothing extra |
| Game captures only | Selected `docs/review/` images and `public/recognition/*.jpg` | Rendered scenes | Underlying material retains its terms | Keep visible map credits and any applicable photo credits and adaptation notices. See exceptions below. |
| Height comparison table | [height-context/output.png](review/height-context/output.png) and [sampling notes](review/height-context/README.md) | Adapted from Google [Open Buildings 2.5D Temporal v1](https://developers.google.com/earth-engine/datasets/catalog/GOOGLE_Research_open-buildings-temporal_v1), using Copernicus Sentinel-2 imagery processed by ESA | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) for the height data; OSM geometry separately | Retain those credits, source and licence links, OSM credit and change history: sampled 2023 predictions and summarised by corridor. Mark further changes. |
| Synthetic facade example | [Artwork manifest](review/facades/result/manifest.json) and [method](facades.md) | Fictional artwork | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | No attribution required for the artwork. The OSM outline in composites still needs credit. |
| **SpotlightCard** (1 January 2027, pre-#310) | Adapted in `public/index.html` | React Bits by David Haz | [MIT + Commons Clause](https://github.com/DavidHDev/react-bits/blob/main/LICENSE.md) | Retain copyright and permission notices; see component restriction below. |
| Kachiguda map snapshot | `public/kachiguda.json` | [OpenStreetMap](https://www.openstreetmap.org/copyright) via `tools/kachiguda.py` | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) | Credit “© OpenStreetMap contributors”, link the licence and make publicly used adapted databases or qualifying changes available under ODbL. |
| Telugu and Hindi street names | [public/street-names.json](../public/street-names.json), built separately by [street_names.py](../tools/street_names.py) | OSM tags and estimated transliterations using OSM and linked [Wikidata labels](https://www.wikidata.org/wiki/Wikidata:Licensing) | OSM: ODbL 1.0; Wikidata structured data: CC0 | Apply the OSM duties above to the derived database. CC0 requires no attribution for the labels alone; preserve [source distinctions](review/street-names/README.md) so estimates remain identifiable. |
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
| React and ReactDOM (1 January 2027, pre-#310) | `18.3.1` UMD from jsDelivr | [MIT](https://github.com/facebook/react/blob/v18.3.1/LICENSE) | Optional spotlight cards; retain copyright and permission notices if bundled. |
| MediaPipe Tasks Vision and gesture model | `@mediapipe/tasks-vision@0.10.22-rc.20250304`, Google model bucket | Apache-2.0 | Optional hand-gesture steering |
| OpenFreeMap tiles, Liberty style | `tiles.openfreemap.org` | OSM data under ODbL; style and schema credits | Show "OpenFreeMap · OpenMapTiles · © OpenStreetMap" (already in `#sourceNote`) |
| OSRM demo router | `router.project-osrm.org` | Demo usage policy; OSM data | Not for heavy use; routes are ODbL-derived |
| Photon search | `photon.komoot.io` | Fair-use policy; OSM data | As above |
| Dear Gormint pothole reports | `deargormint-api.azurewebsites.net` | **No published reuse terms found** | Displayed with a link; not stored. Ask the operator before caching or redistributing. |
| UI and canvas fonts | `system-ui` and installed fallbacks including Noto Sans Telugu and Noto Sans Devanagari | Device-provided | CSS and canvas select local fonts; no font files bundled. |
| Map glyphs | [OpenFreeMap Liberty](https://tiles.openfreemap.org/styles/liberty) → `https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf` | Noto Sans Regular, Bold and Italic: [SIL Open Font License 1.1](https://github.com/google/fonts/blob/main/ofl/notosans/OFL.txt) | MapLibre downloads glyph ranges. `addLocalLabels` requests Regular. When redistributing font data include copyright and OFL text, retain the OFL and respect any reserved font names for modifications. Rendered labels do not put the map under the OFL. |

Development-only dependencies: Python `numpy` (BSD-3-Clause), `pyarrow` (Apache-2.0), `requests` (Apache-2.0), `shapely` (BSD-3-Clause), `pillow` (MIT-CMU), and Node `playwright-core` (Apache-2.0). None of them are shipped to players.

## Component restriction and owner decision

**SpotlightCard, 1 January 2027:** React Bits permits distribution as part of an application but restricts selling, sublicensing or redistributing components themselves, including ports and bundles. Do not offer the adapted component under a project licence. #310 plans to replace it and remove React; verify that change or obtain permission before including the affected code in a licence grant. Earlier snapshots retain their original terms.

The owner decision remains open in [#303](https://github.com/amitrathi2040/devudrive/issues/303) and [#150](https://github.com/amitrathi2040/devudrive/issues/150). A future root `LICENSE` should point to [this inventory](licensing.md) using the path `docs/licensing.md`. Options for original work:

- [MIT](https://opensource.org/license/mit) permits reuse with copyright and permission notices in copies or substantial portions.
- [Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0) includes an express patent grant. Section 4(d) requires preserving applicable NOTICE attributions in distributed derivatives **if the upstream work includes a NOTICE file**. It does not require every project to create one.
- [MPL-2.0](https://www.mozilla.org/en-US/MPL/2.0/) applies source obligations at file level: when distributing executables, make source for covered files, including modifications, available under MPL. Separate files in a larger work can use other terms.
- [GPL-3.0](https://www.gnu.org/licenses/gpl-3.0.html) generally requires conveying a covered modified work as a whole under GPL and providing corresponding source when conveying binaries.
