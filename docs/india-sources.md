# Kachiguda street-name source registry · #63

Reviewed 2026-12-31 for #22 and #60. Use the OSM snapshot for labels and queue gaps for review. **No additional street-name feed cleared for the public game.** A rendered map, a geocoder response and a reusable offline name-to-way table require different permissions. “Hold” means no adequate grant verified for this use. No paid calls or accounts were needed.

## Measured baseline

Run from the repository root with Python and Shapely 2 (Pillow ≥10.1 only for `--image`):

```sh
python3 tools/india-sources-test.py
python3 tools/india-sources.py
python3 tools/india-sources.py --json   # include missing OSM way IDs by descending length inside each area
python3 tools/india-sources.py --image  # regenerate docs/review/india-sources/coverage.jpg
```

![Measured name availability](review/india-sources/coverage.jpg)

| Independent sample | Primary or Telugu | Missing both | Labelled / total clipped centreline metres |
|---|---:|---:|---:|
| First 500 m of stationMarket from Kacheguda station, 30 m buffer | 13/26 | 13 | 1,092.1 / 1,429.8 |
| [OSM relation 7866628](https://www.openstreetmap.org/relation/7866628) | 66/350 | 284 | 9,525.3 / 39,074.7 |

Real [public extract](../public/kachiguda.json), timestamp `2026-12-31T08:36:07Z` at `caecdf764f1b37699604b67291e822eb640ddd75`. [Importer](../tools/kachiguda.py) prefers `name:en` then `name`; neither sample had a separate nonblank `name:te`. This does not identify the script of the primary text. Count each unrestricted road record with positive clipped length once, including crossing streets and separate carriageways. The corridor includes round end caps and is independent of the ward boundary. Samples overlap; don't sum them. These are projected lengths and field counts, not unique streets, official boundaries, actual signage or navigation accuracy. Synthetic tests cover language overlap, whitespace, clipping, restriction, point contact and gap ordering.

## Rights and access decisions

Display means rendering in a product; storage means **persistent derived street labels** joined to our geometry; redistribution includes Git, downloadable assets and forks. Expected utility below is inference unless measured above.

| Source · provenance and access/cost | Display | Storage | Redistribution | Kachiguda utility and next check |
|---|---|---|---|---|
| [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), local extract, free offline | Credit contributors and link licence | Yes, ODbL 1.0 | Preserve notices; share publicly used adapted database under [ODbL](https://opendatacommons.org/licenses/odbl/1-0/) and offer corresponding data or changes | Measured above. Apply this attribution and licence to the way-ID queue too. |
| Mappls / C.E. Info Systems, [reverse geocode](https://github.com/mappls-api/mappls-rest-apis/tree/main/mappls-maps-reverse-geocoding-rest-api-example), console token required. [Free SDK](https://www.mapmyindia.com/api/) subject to approval and fair use; commercial API fee, obtain quote | Licensed UI with visible Powered by MapmyIndia logo; written agreement to mix maps | Hold: derivative product/content restrictions; no fee-avoidance cache | Hold: limited, revocable, non-sublicensable grant | India-specific search promising for through roads. `street` may be **nearest**; `street_dist` cannot resolve parallel lanes. No local calls. |
| Microsoft [Azure Maps Search](https://learn.microsoft.com/en-us/rest/api/maps/search/get-reverse-geocoding), authenticated account; [pricing](https://azure.microsoft.com/en-us/pricing/details/azure-maps/) shows 5,000 free Search transactions, then metered; regional rate not resolved | Licensed context only; no Results overlay on third-party map | No mixed derived database; latency exceptions below | No public joined file or multi-user cache | [India street level supported](https://learn.microsoft.com/en-us/azure/azure-maps/geocoding-coverage); local alley recall unmeasured. Check supplier notices including TomTom. |
| [GHMC Engineering Works](https://www.ghmc.gov.in/Engineering_Works.aspx), public index lists BT Roads XLS and repairs PDF. No browsing fee; offline licence cost unknown | Hold | Hold | Hold | Potential named works on surfaced roads, incomplete for lanes. [Portal terms](https://www.ghmc.gov.in/terms_conditions.aspx) restrict download, display, copying, derivatives and distribution. Index only; request separate release. |
| [OpenCity catalogue](https://data.opencity.in/dataset/?q=hyderabad+roads), intermediary; [CKAN search](https://data.opencity.in/api/3/action/package_search?q=hyderabad%20roads&fl=name,title) and catalogue returned HTTP 403; costs unknown | Hold | Hold | Hold | Coverage unknown. Ask for resource URL, original publisher, vintage and dataset licence. A mirror is not independent corroboration. |
| Telangana [CDMA roads and drainage](https://data.telangana.gov.in/dataset/roads-and-drainage-network-urban-local-bodies), public metadata, no fee shown, updated 2022-12-13 | Hold | Hold | Hold | `e01b3d41-8a0c-415a-a9aa-888a0bba132c`: 72 ULBs, road lengths by material, **ULB Level**, **License Not Specified**. No segment names in described schema. |
| [Registration & Stamps market value directory](https://registration.telangana.gov.in/UnitRateMV/getDistrictList.htm) and [Hyderabad District directory](https://hyderabad.telangana.gov.in/directory/), public forms/index, no viewing fee shown | Hold | Hold | Hold | Locality or ward-block valuation lookup and public institutions respectively. No licensed official street gazetteer verified; don't infer names from locality, postal or property records. |
| [TGSRTC open data](https://www.tgsrtc.telangana.gov.in/open-data), state bus operator, free GTFS via form | Yes with credit | Adaptation and storage allowed for feed | Allowed under feed terms, including commercial use | Possible stop context on bus corridors only. Credit “Contains data provided by TGSRTC”; no implied endorsement or misleading edits. No form submitted. Stops are not street names. |

### Evidence boundaries

- [MapmyIndia API terms](https://www.mapmyindia.com/api/terms-&-conditions), Grant of Licenses, General restrictions and Visible Attribution. The [Mappls terms link](https://about.mappls.com/api/terms-&-conditions) from its REST repository rendered only a shell here. Confirm current plan terms and obtain explicit offline, mixed-map and onward distribution rights before any pilot.
- [Microsoft Customer Agreement Product Terms](https://www.microsoft.com/licensing/terms/productoffering/MicrosoftAzure/MCA), Azure Maps → Database restrictions / API Results: latency cache limited to shorter of header validity and six months; Geocodes may be retained with an active account. Neither exception authorizes enriching our OSM database. Recheck applicable agreement before use.
- [Telangana catalogue](https://data.telangana.gov.in/search/?fulltext=roads): rendered searches returned 7 datasets for `roads`, 9 for `road`, 5 for `GHMC`, zero for `Kachiguda` and `Kacheguda`. Counts can initially show zero while loading. Followed the urban roads record and transit lead; no claim of exhaustive absence. Public access alone does not attach [GODL-India](https://www.data.gov.in/godl).

## Review handoff

Start with corridor ways [694841763](https://www.openstreetmap.org/way/694841763), [160458041](https://www.openstreetmap.org/way/160458041) and [312540653](https://www.openstreetmap.org/way/312540653). Check for subdivisions since the snapshot. Keep unknowns visible as unmapped. Ask GHMC Engineering or the Telangana Open Data Unit for a dated road-centreline release with stable IDs, endpoints, English/Telugu names, aliases, naming orders, boundary version and explicit rights to adapt, combine with OSM, display offline and redistribute publicly under compatible terms. Confirm fees and required attribution.

For each cleared candidate record publisher, resource/version, licence URL, retrieval date, original script, segment ID, matched OSM way and reviewer decision. Verify both endpoints and direction along the segment; defer parallel roads, conflicting aliases and junction-only matches. Report verified new matches against the same 13 and 284 gaps separately. Independent recognition stays with #13.
