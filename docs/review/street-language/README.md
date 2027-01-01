# Street-name language (#161)

Players can choose **English** (default), **తెలుగు Telugu** or **हिन्दी Hindi** for street names in the ride planner or, on phones, in the ride's *Settings & tips*. The choice is saved with the other settings (`coast-drive-v1` → `streetLang`) and persists after a reload.

## Source and coverage

Names come only from OpenStreetMap `name:te` / `name:hi` tags on roads in the bundled `public/kachiguda.json` (© OpenStreetMap contributors, ODbL). Nothing is machine-translated or transliterated. A street's local name is used for every way sharing that exact mapped name. If ways disagree, the name stays in English.

| Extract 2026-12-31T08:36:07Z | Named streets | `name:te` | `name:hi` |
|---|---|---|---|
| Distinct road names | 194 | 5 | 0 |
| Named road records | 472 | 16 | 0 |

A live Overpass query of the same bounds at the extract date returned the same result: 16 ways (5 names) with `name:te` and none with `name:hi`. Telugu names: Hyderguda Main Road, Public Garden Road, Basheer Bagh Flyover, AG Office Road, Nampalli Assembly Road - Public Garden Road. None are within the first 500 m from Kacheguda Railway Station. `tools/kachiguda.py` now keeps `name:hi` for future bakes. The extract was not rebaked, so map geometry is unchanged.

## What changes

- The street HUD, mini-map labels and caption, cross-street cue, turn directions, route review list and roadside signs use the chosen script when a mapped name exists. Signs show the local name above the English name.
- Without a mapped name, the English name is shown and the HUD label says `NO TELUGU NAME` / `NO HINDI NAME`.
- Spoken guidance always uses the mapped English names, so an English voice never reads Telugu or Devanagari.
- Fonts are the system stacks already used for Telugu boards (Noto Sans Telugu, Telugu Sangam MN, Nirmala UI), plus the system Devanagari fonts (Noto Sans Devanagari, Kohinoor Devanagari, Devanagari Sangam MN, Mangal). No font files are added.
- Route-learning logic, Learn/Test scoring and route matching still compare the mapped English names.

Not covered: Photon place search (`lang=en` only; Photon has no Telugu or Hindi option), landmark/place names and bus boards.

## Checks

`node tools/street-language.cjs` (Chrome + playwright-core) covers default English, switching to Telugu, the Telugu HUD, mini-map and two-line signs, directions, fallback on the station street, reload persistence, in-ride switching to Hindi with fallback, and returning to English. `node tools/street-language.cjs --capture BASE_SHA` writes these images.
