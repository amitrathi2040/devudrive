# Licensed street imagery and textured 3D · #164 · 2027-01-01

[#2 roadmap](https://github.com/amitrathi2040/devudrive/issues/2) · [#53](https://github.com/amitrathi2040/devudrive/issues/53) · [#13](https://github.com/amitrathi2040/devudrive/issues/13) · open sources in [#166](https://github.com/amitrathi2040/devudrive/issues/166#issuecomment-8275629731) · lane alignment in [#172](https://github.com/amitrathi2040/devudrive/issues/172)

## Result

- **Google Street View has dated, official, 360° coverage at every sampled point on the station 0–500 m corridor and along the whole of way B (28110959), about every 25 m.** Most of it was captured in Apr 2026.
- **Way A (281764070) has official Google coverage only at its two ends.** The 25–75 m interior has no Street View, only 2022 user-contributed photo spheres. Apple Look Around shows the same gap: its coverage layer follows B, not A's interior.
- **Apple Look Around and Mappls RealView also cover the station road and way B** in their public viewers. Apple shows no capture date on the web. Mappls needs sign-in to zoom further or open panoramas, so its dates and its coverage of way A are unknown.
- **Bing Streetside was not available at the station.** No Azure Maps street-level imagery product was found.
- **Google Earth shows a textured surface here, with imagery dated 27 Sep 2026.** At street scale it is coarse, and facades are not legible, unlike the San Francisco positive control. Whether the Map Tiles API serves a building mesh here is **unverified**, because no key was used.
- **Cesium ion coverage at the samples is unknown: not checked, because it needs an ion account and token.** Its textured 3D layer is Google Photorealistic 3D Tiles, so it cannot exceed Google's unverified coverage. Cesium's [published plans](https://cesium.com/platform/cesium-ion/pricing/) do not fit a public game: the free Community plan is *evaluation only, individual use*, and the paid Commercial (US$149/month) and Premium (US$499/month) plans cover *individual or internal enterprise use*, with integrator pricing and licensing from sales.
- **No published terms from these providers grant a right to build game geometry, textures or offline assets from their imagery.** Google explicitly forbids building 3D models or storing content outside its services. At most they allow live, attributed in-app viewing under each provider's API terms, and the access conditions differ: Google needs a billing account but has free monthly caps per SKU; Apple gives free daily quotas with a paid developer membership; Cesium's free plan is for evaluation only, and public-app use needs integrator licensing; Mappls publishes no terms for this use. A derivative licence needs a written commercial agreement, for example with an imagery owner such as Google's Indian capture partners or Mappls, and no public price exists for one.

Coverage in a provider's viewer is not permission to copy its imagery. It shows *where* a future licensed or independent capture would succeed, and it makes **way B the better #172 candidate** than way A.

## Method and limits

- **Date:** 2027-01-01, 14:30–15:45 IST.
- **Browser:** Google Chrome on macOS, driven by Playwright at 1100–1280 px. All viewers were public, with no sign-in, API key, account, paid call or download.
- **Google:** each point was opened with the documented [Maps URL](https://developers.google.com/maps/documentation/urls/get-started#street-view-action) `map_action=pano&viewpoint=LAT,LNG`. The note records whether the viewer showed official Google imagery, a user photo sphere or *No Street View imagery*, the "Image capture" month, and the distance from the snapped panorama to the way.
- **Apple:** the binoculars control on [maps.apple.com](https://maps.apple.com/) highlights covered streets and opens the nearest view.
- **Mappls:** coverage is the teal RealView layer at [mappls.com/realview](https://www.mappls.com/realview).
- **Screenshots were for the reviewer only.** They are not stored in this repository, and no imagery, panorama ID or provider coordinate is published here.
- **Positive controls:**
  - Charminar: Google panorama, Jun 2013.
  - San Francisco: Google Earth textured 3D mesh, 11 Apr 2024.
- **Not tested:**
  - real phones
  - API metadata endpoints, because a key is required
  - Apple dates, because the web viewer hides them
  - the Mappls panorama viewer, because sign-in is required
  - Google's keyed 3D Tiles root
  - Cesium ion, because it requires an ion account and token
  - any provider history beyond "See more dates"
  - whether anything has changed since today's check

## Samples

Sample geometry comes from the OpenStreetMap API on 2027-01-01 (© OpenStreetMap contributors, ODbL). It matches the #165 and #166 selection:

| ID | Sample | Query points |
|---|---|---|
| S | Station 0–500 m west: saved `stationMarket` line, [street-sources](street-sources.md) | 17.389360,78.498936 → 17.389882,78.494343, every 100 m |
| A | [way 281764070](https://www.openstreetmap.org/way/281764070), residential, 98 m | along the way every 25 m |
| B | [way 28110959](https://www.openstreetmap.org/way/28110959), residential, 307 m, meets A at its south end | along the way every 25 m |

Each point is linked in the Google table and opens the live public viewer. The station forecourt is the S 0 m point. The forecourt loop in front of the building was checked separately in Apple and Mappls.

## Coverage matrix

| Provider · evidence | S · station 0–500 m | A · 281764070 | B · 28110959 |
|---|---|---|---|
| **Google Street View** (official, observed) | **Covered** at all 6 points, 0–7 m from the line. Start Oct 2024, 100–491 m Apr 2026 | **Ends only:** 0 m Apr 2026, 98 m Dec 2021. 25/50/75 m say *No Street View imagery*; the nearest are third-party photo spheres from Feb/Mar 2022 | **Covered** at all 14 points, 0–3 m from the way. 0–225 m Apr 2026; 250 m Oct 2024; 275 m Apr 2025; 300–307 m Dec 2021 |
| **Apple Look Around** (observed; date hidden) | Station road and corridor highlighted; a view opened at both ends. Forecourt lanes not highlighted | Interior **not highlighted**. The nearest view snapped to the A/B junction | Highlighted; views opened at 100 m and 225 m |
| **Mappls RealView** (public coverage layer only) | Teal lines on Kachiguda Station Road and the forecourt/bus-station loop | **Unknown**: not resolvable before the sign-in wall | Teal line through the Mappls "Chappal Bazar Road Number 1" place on B |
| **Bing Streetside** (observed) | Streetside URL fell back to aerial; no Streetside control | Not tested, as station test was negative | Not tested |
| **Google 3D** (Earth web observed; API unverified) | Textured surface, imagery 27 Sep 2026; facades not legible | Same | Same |
| **Cesium ion** (not accessible without an ion account) | **Unknown.** Google 3D Tiles are the same dataset as the row above; Cesium OSM Buildings are derived from OSM and not checked | Unknown | Unknown |
| **Open sources** (#166) | Panoramax 0; Commons 11 geotags, no street sequence | 0 / 0 | 0 / 0 |

### Google Street View points

Distances are from the panorama the viewer snapped to, to the sampled way, rounded to metres. Links open the public viewer at our own query point.

| Sample · metres | Query | Result | Capture | Dist. |
|---|---|---|---|---|
| S 0 | [17.389360,78.498936](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=17.389360,78.498936) | official | Oct 2024 | 6 |
| S 100 | [17.389466,78.498000](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=17.389466,78.498000) | official | Apr 2026 | 5 |
| S 200 | [17.389573,78.497064](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=17.389573,78.497064) | official | Apr 2026 | 4 |
| S 300 | [17.389679,78.496129](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=17.389679,78.496129) | official | Apr 2026 | 7 |
| S 400 | [17.389785,78.495193](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=17.389785,78.495193) | official | Apr 2026 | 0 |
| S 491 | [17.389882,78.494343](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=17.389882,78.494343) | official | Apr 2026 | 5 |
| A 0 (north end) | [17.390336,78.491556](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=17.390336,78.491556) | official | Apr 2026 | 5 |
| A 25 | [17.390114,78.491517](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=17.390114,78.491517) | **none**; user photo sphere | Feb 2022 | 2 |
| A 50 | [17.389892,78.491479](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=17.389892,78.491479) | **none**; user photo sphere | Mar 2022 | 15 |
| A 75 | [17.389671,78.491440](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=17.389671,78.491440) | **none**; user photo sphere | Mar 2022 | 15 |
| A 98 (B junction) | [17.389463,78.491404](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=17.389463,78.491404) | official | Dec 2021 | 5 |
| B 0 | [17.389916,78.490258](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=17.389916,78.490258) | official | Apr 2026 | 4 |
| B 25 | [17.389882,78.490491](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=17.389882,78.490491) | official | Apr 2026 | 0 |
| B 50 | [17.389827,78.490719](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=17.389827,78.490719) | official | Apr 2026 | 1 |
| B 75 | [17.389723,78.490927](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=17.389723,78.490927) | official | Apr 2026 | 0 |
| B 100 | [17.389611,78.491131](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=17.389611,78.491131) | official | Apr 2026 | 1 |
| B 125 | [17.389495,78.491333](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=17.389495,78.491333) | official | Apr 2026 | 2 |
| B 150 | [17.389413,78.491552](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=17.389413,78.491552) | official | Apr 2026 | 2 |
| B 175 | [17.389336,78.491773](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=17.389336,78.491773) | official | Apr 2026 | 0 |
| B 200 | [17.389251,78.491991](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=17.389251,78.491991) | official | Apr 2026 | 0 |
| B 225 | [17.389162,78.492208](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=17.389162,78.492208) | official | Apr 2026 | 2 |
| B 250 | [17.389073,78.492423](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=17.389073,78.492423) | official | Oct 2024 | 0 |
| B 275 | [17.388999,78.492646](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=17.388999,78.492646) | official | Apr 2025 | 3 |
| B 300 | [17.388925,78.492868](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=17.388925,78.492868) | official | Dec 2021 | 1 |
| B 307 | [17.388904,78.492932](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=17.388904,78.492932) | official | Dec 2021 | 2 |

"See more dates" appeared at S 100–491, A 0 and B 0–275, so older captures also exist there. Each official panorama is 360°, so both travel directions are visible from the same position. The user photo spheres belong to third parties: Google marks them "Images may be subject to copyright", and their rights are not Google's to grant.

**City-level context, not sample evidence:** Google launched Street View in India on [27 Jul 2022](https://blog.google/intl/en-in/products/explore-communicate/google-announces-local-partnerships-to-build-a-more-helpful-maps-experience-in-india/). It named Hyderabad among 10 launch cities, using imagery licensed from Genesys International and Tech Mahindra. That is why a licence for *derivatives* would have to come from the imagery owner, not from Google Maps Platform.

## Rights for a browser game

| Provider | Live in-game viewing | Offline textures, models or tracing | Published cost · access |
|---|---|---|---|
| **Google Street View / Maps JS panorama** | Allowed under the [Google Maps Platform Terms](https://cloud.google.com/maps-platform/terms) with a key, billing and Google Maps attribution ([policies](https://developers.google.com/maps/documentation/streetview/policies)) | **No.** §3.2.3 forbids pre-fetching, storing or redistributing content, and creating content from it. It names building 3D models and a location index from Street View. Only panorama IDs may be stored. Consumer [Maps terms](https://www.google.com/help/terms_maps/) §2 also forbid copying content, bulk download and creating a new product from it | Per-event SKUs with free monthly caps. #168 recorded first paid tiers from the official [price list](https://developers.google.com/maps/billing-and-pricing/pricing) (indexed 2026-12-16): Static Street View US$7, Street View Tiles US$2 per 1,000 events. Reconfirm before any call |
| **Google Photorealistic 3D Tiles** | Visualization only, with attribution ([tile policies](https://developers.google.com/maps/documentation/tile/policies)) | **No.** Tile policies exclude offline use, image analysis, object detection and geodata extraction | US$6 per 1,000 root-tileset events at first paid tier (#168 record). Sample coverage unverified without a key |
| **Cesium ion** (Google 3D Tiles, Cesium World Terrain, OSM Buildings) | Streaming from ion with an ion account; Google logo required, and Bing assets may not be combined with Google tiles ([usage guide](https://cesium.com/learn/ion/content-usage-and-attribution-guide/)). **No listed plan covers a public game:** Community is *evaluation only, individual use*; Commercial and Premium are *individual or internal enterprise use*. The [FAQ](https://cesium.com/learn/google-photorealistic-3d-tiles-with-cesium-ion-faq/) says the licence depends on the application and who accesses it, and standard terms do not permit sublicensing ion in a solution for other organizations; integrator licensing is via sales | **No** for Google tiles, because Google terms still apply. Cesium OSM Buildings are untextured OSM-derived boxes, no better than our own OSM pack | [Pricing](https://cesium.com/platform/cesium-ion/pricing/) read 2027-01-01: Community US$0 (1,000 Google 3D Tiles/month), Commercial US$149/month (5,000), Premium US$499/month (10,000). Integrator price not published |
| **Apple Look Around** (MapKit JS [`LookAround`](https://developer.apple.com/documentation/mapkitjs/lookaround), MapKit JS 5.79+) | Possible in a web page with a Maps token from a paid Apple Developer Program membership. Apple notes not all places support it | No public grant to save or derive imagery found; assume **no** | [MapKit JS](https://developer.apple.com/maps/web/): 250,000 map views and 25,000 service calls free per day per membership. Membership fee applies |
| **Mappls RealView** ([API page](https://about.mappls.com/api/realview-api/), [docs](https://github.com/mappls-api/mappls-web-maps-js/blob/main/docs/V3.0/RealView.md)) | SDK/widget with an access token; terms for a public game not published | Not published; **written licence required** | No public rate. Quote needed |
| **Bing Maps / Azure Maps** | No Streetside at sample; [Bing Maps for Enterprise retires 30 Jun 2028](https://learn.microsoft.com/en-us/azure/azure-maps/migrate-bing-maps-overview). No Azure Maps street-level imagery service was found | n/a | n/a |
| **Open or contributor sources** (Mapillary, KartaView, Panoramax, Commons, IDD, GHMC) | See [#166](https://github.com/amitrathi2040/devudrive/issues/166#issuecomment-8275629731) and [street-sources](street-sources.md); not repeated here | Per-item licences (e.g. CC BY-SA) when available; no sample sequence verified | Free or gated; see #166 |

This is a technical reading of public terms, not legal advice. The owner should confirm any commercial agreement.

## Unknowns

- Apple Look Around capture dates; Mappls RealView dates and its coverage of way A, which are behind sign-in.
- Whether Google's keyed Photorealistic 3D Tiles include a building mesh at these blocks, and its resolution. The same question applies to Cesium ion, which streams that dataset.
- Cesium integrator licensing terms and price for a public browser game; none is published.
- Exact Google panorama positions and headings. Only the viewer-reported month and snapped distance were recorded; the metadata API would need a key.
- Whether Genesys International, Tech Mahindra or Mappls will licence derivative use, such as frontage modelling or reference textures, for a small public web game, and at what cost.
- Whether coverage has changed since 2027-01-01.

## Smallest next tests

1. **For #172, use way B rather than way A.** B has official 360° coverage about every 25 m, with Apple and Mappls coverage too; A's interior has none. This is a choice of lane backed by evidence; it does not license reusing the imagery.
2. **Ask for a written derivative licence and quote** from Mappls and Genesys International, covering only way B (307 m) and S 0–500 m: both directions, about 25 m spacing, frontage modelling and reference textures for a public browser game, attribution and retention. No data exchange or account until the owner approves.
3. **If the owner approves a keyed test:** one Street View metadata call per B point (metadata only, free-tier scale), plus one Photorealistic 3D Tiles root request at B, to settle panorama dates, positions and mesh presence. Store panorama IDs only, which is the permitted exception.
4. Live in-game Street View as a *reference panel* is technically possible, but it adds a billed third-party dependency. It would also send the player's location to Google. Treat it as a separate product and privacy decision, not part of #164.

## Dated source register

- **2027-01-01:**
  - public-viewer checks above, in Google Maps, Google Earth web, Apple Maps web, Bing Maps and Mappls
  - Google [tile](https://developers.google.com/maps/documentation/tile/policies) and [Street View](https://developers.google.com/maps/documentation/streetview/policies) policies read directly
  - [Google Maps End User Additional Terms](https://www.google.com/help/terms_maps/), last modified 27 Jan 2026
  - [MapKit JS LookAround](https://developer.apple.com/documentation/mapkitjs/lookaround) and [MapKit JS quotas](https://developer.apple.com/maps/web/)
  - Cesium [usage guide](https://cesium.com/learn/ion/content-usage-and-attribution-guide/) and [3D Tiles FAQ](https://cesium.com/learn/google-photorealistic-3d-tiles-with-cesium-ion-faq/), found by search; Cesium ion [pricing and usage rights](https://cesium.com/platform/cesium-ion/pricing/) read directly
  - Microsoft Learn [Bing retirement](https://learn.microsoft.com/en-us/azure/azure-maps/migrate-bing-maps-overview), updated 22 Dec 2026
- **2027-01-01:** the draft #168 price and Mappls documentation records, gathered through search because DNS was blocked on that runner, are kept where marked.
- **2022-07-27:** Google India Street View launch, [blog](https://blog.google/intl/en-in/products/explore-communicate/google-announces-local-partnerships-to-build-a-more-helpful-maps-experience-in-india/).
- Open-source audits: [#166 matrix](https://github.com/amitrathi2040/devudrive/issues/166#issuecomment-8275629731) and [frontage study](review/frontage-study/README.md).
