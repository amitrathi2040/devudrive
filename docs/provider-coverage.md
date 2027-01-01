# Licensed street imagery and textured 3D · 2027-01-01

## Result

**No provider's street-facing coverage is verified on any requested sample.** The
dated sample checks below distinguish a catalog query returning no result from
provider coverage that was not queried. A nearby photo, country-level service
claim, covered entrance hall, or textured 3D city view is not proof of a
street-facing image of a particular frontage.

No paid calls, credentials, accounts, downloads, or provider-image extraction
were used. Public source pages could not be opened from this runner because DNS
lookups were blocked. Official documentation details below were found in
search-indexed results on 2027-01-01; those results are not a substitute for
checking the linked terms at procurement or release time. Sample query results
are from the dated public audit in [#166](https://github.com/amitrathi2040/devudrive/issues/166#issuecomment-8275629731).

## Street-facing sample matrix

The sample extents follow the final #165 review: station forecourt, the westbound
first 500 m from the station, and ordinary ways
[281764070](https://www.openstreetmap.org/way/281764070) (A) and
[28110959](https://www.openstreetmap.org/way/28110959) (B). Way IDs are stable
sample references, not imagery evidence.

| Sample | Panoramax public catalog | Commons geosearch and visual review | Google Street View / 3D Tiles | Mappls RealView / 3D |
|---|---|---|---|---|
| Station forecourt | 0 items in the [corridor-box query](https://api.panoramax.xyz/api/search?bbox=78.4939,17.3887,78.4994,17.3905&limit=1); this box is not a forecourt-only test. | [11 files in the corridor box](https://commons.wikimedia.org/w/api.php?action=query&list=geosearch&gsnamespace=6&gslimit=100&format=json&gsbbox=17.3905%7C78.4939%7C17.3887%7C78.4994), not 11 forecourt views. Two 2023 “entrance” files show a covered hall; the separate 2026 forecourt lead has no verified street-facing heading. **Exterior coverage unknown.** | Not queried at the sample. **Unknown.** | Not queried at the sample. **Unknown.** |
| First 500 m west from station | 0 items in the [corridor-box query](https://api.panoramax.xyz/api/search?bbox=78.4939,17.3887,78.4994,17.3905&limit=1). | [11 files in the corridor box](https://commons.wikimedia.org/w/api.php?action=query&list=geosearch&gsnamespace=6&gslimit=100&format=json&gsbbox=17.3905%7C78.4939%7C17.3887%7C78.4994); the count does not establish a continuous sequence or western-end frontage. **Street-facing coverage unknown.** | Not queried at the sample. **Unknown.** | Not queried at the sample. **Unknown.** |
| Way A · 281764070 | 0 items in its [query box](https://api.panoramax.xyz/api/search?bbox=78.4911,17.3891,78.4919,17.3907&limit=1). | 0 files in its [query box](https://commons.wikimedia.org/w/api.php?action=query&list=geosearch&gsnamespace=6&gslimit=100&format=json&gsbbox=17.3907%7C78.4911%7C17.3891%7C78.4919). This is not a claim that no imagery exists outside these indexes. | Not queried at the sample. **Unknown.** | Not queried at the sample. **Unknown.** |
| Way B · 28110959 | 0 items in its [query box](https://api.panoramax.xyz/api/search?bbox=78.4899,17.3886,78.4933,17.3902&limit=1). | 0 files in its [query box](https://commons.wikimedia.org/w/api.php?action=query&list=geosearch&gsnamespace=6&gslimit=100&format=json&gsbbox=17.3902%7C78.4899%7C17.3886%7C78.4933). This is not a claim that no imagery exists outside these indexes. | Not queried at the sample. **Unknown.** | Not queried at the sample. **Unknown.** |

**What the counts mean.** The dated #166 audit used public Panoramax and Commons
queries over the station corridor and each way's bounding box. Panoramax returned
zero items for these query areas; Commons returned 11 for the wider station
corridor, zero for A and zero for B. These are bounded index results, not proof
of absence across every instance, archive, or provider. The two 2023 CC0 station
entrance files show a covered hall rather than a verified street exterior, as
documented in [the Commons review](commons.md). No provider imagery is reproduced
here.

## Provider access, rights, and cost

| Source | Public evidence and access result | In-game viewing vs. offline derivatives | Published cost / next commercial step |
|---|---|---|---|
| **Google Street View** | The [metadata API docs](https://developers.google.com/maps/documentation/streetview/metadata) describe a way to check whether a panorama exists and return its position, date, and copyright; the docs warn metadata locations are accurate to 50 m. The [quick reference](https://developers.google.com/maps/documentation/streetview/quick-reference) describes static images and metadata. No request was made: no key/account was available, and no sample-level result was obtained. | A live, attributed API display is a possible integration, subject to the applicable Google agreement and display rules. Google [Street View policies](https://developers.google.com/maps/documentation/streetview/policies) prohibit exporting, extracting, or scraping content for use outside Google services and generally prohibit prefetching, indexing, storage, and caching (panorama IDs are an exception). **Do not bake panoramas into offline game assets.** | The [official price list](https://developers.google.com/maps/billing-and-pricing/pricing), indexed 2026-12-16, lists Static Street View at **US$7 per 1,000 billable events** at the first listed paid tier; volume pricing and usage thresholds apply. Confirm current tier, billable event, attribution, and game eligibility before any owner-authorized live test. |
| **Google Photorealistic 3D Tiles / Street View Tiles** | The [Map Tiles API](https://developers.google.com/maps/documentation/tile/quick-reference) documents Photorealistic 3D Tiles in OGC 3D Tiles format and Street View Tiles, including Unity/Unreal renderers. It does not establish coverage on these blocks. No root tileset or imagery request was made. | The API is for map visualization; use in an interactive game remains subject to the API agreement, attribution, and display policies. The [tile policies](https://developers.google.com/maps/documentation/tile/policies) prohibit unauthorized caching, extraction, and offline use. **No offline tiles, renders, or derived geometry.** | The [official price list](https://developers.google.com/maps/billing-and-pricing/pricing), indexed 2026-12-16, lists Street View Tiles at **US$2 per 1,000 billable events** and Photorealistic 3D Tiles at **US$6 per 1,000 root tileset events** at their first listed paid tiers. Confirm current tier and billing semantics before a live test. |
| **Mappls RealView / 3D** | Mappls [RealView documentation](https://developer.mappls.com/documentation/sdk/Web/Web%20JS/docs/V3.0/RealView/) describes panoramic views from specific road locations; its [RealView product page](https://about.mappls.com/api/realview-api/) describes 360° imagery and tailored 3D imagery. The [RealView widget docs](https://developer.mappls.com/documentation/sdk/widgets/mappls-realview-widget/readme/) require an API access token and allow a 20–1,000 m default search radius. No token, account, live demo, or location query was used. **All sample coverage unknown; a nearby panorama would need position and bearing verification.** | Public docs describe in-app API/SDK viewing, but do not establish this game's redistribution grant or a right to retain imagery/geometry. Treat a live game display as **unapproved pending written license terms**; do not make offline derivatives. | No public RealView rate was found in the indexed official docs. Request a written quote and terms covering four sample locations, in-game display, attribution, caching, and offline derivatives. |
| **Mapillary** | Its [FAQ](https://help.mapillary.com/hc/en-us/articles/8348198426396-Mapillary-FAQ) says the service is free. The dated #166 audit says Graph and tile access required authorization; no sample imagery was requested. **Coverage unknown at all four samples**—a global/country listing is not block-level evidence. | The [contributor license explanation](https://help.mapillary.com/hc/en-us/articles/115001770409-CC-BY-SA-license-for-open-data) says contributions are CC BY-SA, while Mapillary's terms include exceptions and platform requirements. Use a specific image in a game only after checking its record, attribution, share-alike obligations, and applicable API/platform terms. Do not scrape or bulk-export. | No usage fee is listed in the FAQ. There is no verified sample to license or price. A no-account public-viewer check is the next test; confirm any API/app requirements and per-image obligations before integration. |
| **KartaView** | The sample-bounded photo and sequence requests recorded in [#166](https://github.com/amitrathi2040/devudrive/issues/166#issuecomment-8275629731) returned HTTP 400 “Restricted access”; coverage and bounding-box behavior remain unknown. The [terms page](https://kartaview.org/terms#terms3) was not readable in that audit. | No permission for in-game display or offline derivatives was verified. Do not reuse imagery until a provider terms page or written grant resolves access and rights. | No applicable public price or confirmed license was found. Ask for public sample access and written commercial/game-use terms; no API call beyond the recorded blocked probe. |
| **Panoramax** | The public `api.panoramax.xyz` catalog returned 0 items for the corridor and both way boxes in the dated [#166 audit](https://github.com/amitrathi2040/devudrive/issues/166#issuecomment-8275629731). This does not exclude other instances or uncatalogued material. | Panoramax's [federated catalog documentation](https://docs.panoramax.fr/federated-catalog/) says image rights are per contribution; catalog terms describe CC BY-SA 4.0 for images/derivatives and permitted licenses for derived data. Check each item's license and attribution before any in-game use or offline derivative. No image was found to use. | The catalog is public; no commercial sample, provider quote, or instance-specific imagery grant was established. No charge was incurred. |
| **GHMC / municipal** | The [GHMC GIS survey PDF](https://www.ghmc.gov.in/GHMC%20GIS%20Integrated%20Survey%20Details.pdf) returned 404 in the #166 audit. Its [portal terms](https://www.ghmc.gov.in/terms_conditions.aspx) describe a personal, limited, non-transferable, revocable portal-use license, not a street-imagery redistribution grant. No open municipal street-imagery export was verified. | No permission for game display or offline derivatives was found. Portal access alone is not a data license. | No public imagery price or export offer found. A municipal data license/quote would be required before use. |
| **India Driving Dataset (IDD)** | The official [IDD site](https://idd.insaan.iiit.ac.in/) describes forward-facing Hyderabad/Bangalore driving images, but no geolocated sequence was matched to these samples. Its [download page](https://idd.insaan.iiit.ac.in/dataset/download/) requires login and says the license is displayed before download; no account or download was made. | Presence of Hyderabad imagery does not prove a requested street or permission for public game use. License and derivative rights remain unknown; no download or offline derivative. | No public game-use price/license was found. Obtain the dataset license before any sample-level comparison or reuse; no account or quote request was made. |

**Google rate note.** Dollar amounts above are the first listed per-event rates
visible in the official price-list search result on 2027-01-01, not a project
quote. Monthly free usage thresholds, volume tiers, taxes, and current terms can
change the actual cost. No API billing account was created and no call was made.

## Smallest next test

Use the providers' public viewers, without sign-in, to inspect only the four
sample areas. For each visible candidate, record its public permalink, capture
date, camera position, bearing, and whether the frame actually faces an outdoor
street frontage. For 3D, record whether textured building surfaces are visible
at block scale and whether the scene is a live service view rather than a
reusable export. If a viewer or exact result requires an account, token, or paid
request, stop and mark that sample unknown; ask the provider for a no-cost
coverage confirmation and written game-use/offline rights and price instead.
Do not infer coverage from a country list or use downloaded provider imagery.

## Dated source register

* **2027-01-01:** Final selected ways and distances in #165 are recorded in the
  [owner's sample note](https://github.com/amitrathi2040/devudrive/issues/165#issuecomment-8275799441).
* **2027-01-01:** Panoramax and Commons sample-box outputs, access failures,
  licensing notes, and the station-image review are in the
  [public #166 audit comment](https://github.com/amitrathi2040/devudrive/issues/166#issuecomment-8275629731).
* Official Google pages above list update dates 2026-12-04 through 2026-12-19
  in search results. Mappls official docs and the other linked documentation
  were surfaced in search on 2027-01-01; where no update date is published, it
  is not inferred. Direct page reads from this runner were blocked by DNS.
