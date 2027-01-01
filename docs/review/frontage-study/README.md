# Looking beyond camera geotags · 1 January 2027

[Street evidence #166](https://github.com/amitrathi2040/devudrive/issues/166) · [recognition pilot](../street-pilot/README.md) · [geographic scan](../../commons.md)

## A public frontage on Station Road

The [2019 Prathima Hospital photograph](https://commons.wikimedia.org/?curid=81104752) by Adbh266 ([CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/), 7 August 2019 per EXIF) shows the hospital name, a dark ground level, narrow awning, horizontal silver strips across blue side glazing and a warm right edge. The photo lacks a camera location and cuts off the roof. No pixels, branding artwork, people or vehicle markings were imported. The new study uses original geometry and plain lettering. It is an approximation, not a reviewed wall texture or a recognition result.

The [mapped hospital](https://www.openstreetmap.org/node/8759154274) lies inside [outline 353822563](https://www.openstreetmap.org/way/353822563). The chosen short edge faces [Station Road](https://www.openstreetmap.org/way/313328716) across [a service drive](https://www.openstreetmap.org/way/1322058918), with access ways to either side. That is a plausible orientation, **not a confirmed door**. The existing estimated shell height remains; horizontal strips do not represent floors. Neither the current appearance nor the position of the gate is established. No access change. A stale occupant or changed edge falls back to the generic facade; a reviewed bundle takes precedence.

Run `node tools/frontage-study.cjs --capture` with Chrome and playwright-core. The same walking-height camera sees the generic fallback and the study at desktop and phone sizes. External photos are blocked. This test checks the scene, not photographic correspondence.

![Generic fallback](desktop-before.jpg)
![Observed palette and panel rhythm, estimated placement](desktop-after.jpg)

## Repeatable source discovery

Run `python3 -B tools/street_leads.py --all` (or omit `--all` for the two core localities). This complements geosearch with public locality names from the map, spelling variants and Telugu, limited to 100 Commons hits per search. It uses the existing date and licence filters, then a broad subject filter. Search rank, category mentions and dates do not establish location. No automatic model changes. A partial run returned 248 unique files, 129 date/licence passes and 29 title leads; 28 of 46 searches reported busy and one was truncated. These are discovery counts, not coverage percentages. Retry incomplete searches before treating them as evidence of absence.

Additional images visually inspected, beyond the geotagged pilot. Links point to the original file pages and terms:

| Source | Visible cue and decision |
|---|---|
| [Kacheguda entrance](https://commons.wikimedia.org/?curid=202477185), Mokshatarun, 25 July 2026, CC BY 4.0 | Frontal clock tower, street median and autos. No camera coordinates. Reserve as an independent candidate pending pose and rights review, not training art. |
| [Jagdish Market](https://commons.wikimedia.org/?curid=67406600), Mouryan, 9 March 2018, CC BY-SA 3.0 | Narrow illuminated market and closely spaced frontages; no verified segment, night only. |
| [King Koti Road](https://commons.wikimedia.org/?curid=124528302), adbh266, 23 October 2022, CC BY-SA 4.0 | Shuttered fronts opposite trees. No camera point; do not transplant to a different lane. |
| [Gunfoundry Street 3](https://commons.wikimedia.org/?curid=179638007), Tushar0034, 5 December 2025, CC BY 4.0 | Narrow opening between shops. Apparent camera near the start of [way 280699576](https://www.openstreetmap.org/way/280699576), but EXIF direction 231° magnetic conflicts with the roughly eastbound mapped approach. Reject alignment pending independent resolution. |
| [Kachiguda traffic police station](https://commons.wikimedia.org/?curid=124475583), adbh266, 22 October 2022, CC BY-SA 4.0 | Gate, overhead sign and small booth, but no camera position. Not enough to attach to a specific wall. |

## Viewer checks, not assets

Opened the [official Maps URL](https://developers.google.com/maps/documentation/urls/get-started#street-view-action) panorama action for pilot views 01, 05, 15 and 17 using their coordinates and headings. Chrome reported unavailable imagery, including on the documented Eiffel Tower control. **Inconclusive** for every location. No panorama captured or extracted. [Mappls RealView](https://about.mappls.com/realview/) lists Hyderabad but its demo links to Secunderabad Junction, not these lanes. The viewer requested login and the [web SDK](https://github.com/mappls-api/mappls-web-maps-js/blob/main/docs/V3.0/RealView.md) requires authorized access. No redistribution permission inferred.

The first 500 m and the two Chappal Bazaar streets still lack a confirmed, reusable two-direction sequence. Keep [#172](https://github.com/amitrathi2040/devudrive/issues/172) open. Seek dated captures on both sides of each junction with direction, rights and separate held-out frames; do not count modelling references toward the trial.
