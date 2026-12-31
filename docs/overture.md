# Kachiguda road-name audit (#62)

**Zero independently verified additions.** On 2026-12-31 we queried Overture Maps Foundation release `2026-12-16.0`. All 1,288 named segments share at least one OSM way with the bundled map. The four unnamed rows that ranked first in spatial matching need separate evidence before anyone labels them.

## Repeat the query

From the repository root in a Python 3.11 environment, using fresh output paths:

```sh
python3 -m pip install numpy==1.24.3 pyarrow==11.0.0 requests==2.31.0 shapely==2.1.2
python3 -B tools/overture_test.py -v
python3 -B tools/overture.py tools/overture.geojson
```

The script lists the public `overturemaps-us-west-2` bucket under `release/2026-12-16.0/theme=transportation/type=segment/`. No account or API key is needed. It rejects empty/truncated listings, non-206 or inconsistent ranges and Parquet reads over 512 MiB cumulative (listing and protocol overhead excluded). If a release expires, choose another listed version with `--release YYYY-MM-DD.N`, check its schema and rights again and record new results separately.

* Bounds from `public/kachiguda.json`: west 78.465, south 17.376, east 78.509, north 17.403. This is the full map rectangle, not the ward polygon. Parquet bbox min/max eliminated all but 5 of 16,512 row groups across 128 files; projected reads including footers totaled 273,948,909 bytes.
* Require `subtype=road`, overlapping bbox and actual LineString intersection, including boundary touches. Keep full lines for matching. Of 6,589 intersecting road segments, 1,288 (19.5%) had nonblank `names.primary` after trimming. These are segments, not unique streets or necessarily drivable roads. No alternate names, route numbers or inferred labels substituted.
* Output: RFC 7946 FeatureCollection, WGS84 longitude/latitude, sorted by segment ID. Properties: `id`, `name`, `source`, `license`, `observed_at` (release date, **not** field observation), `road_class`, `layer`, `source_url` (public Parquet object), `lineage` (release, credit, sources and level rules). Only one segment has a single explicit whole-line level; 24 have partial/complex rules and 1,263 have none. Unknown layers stay null.
* Map snapshot `2026-12-31T08:36:07Z`, SHA-256 `02fbb3ed063b740cb7244cfb964ceec96d4d831ee1ff43c2222abfe739107744`. Local GeoJSON SHA-256 `fe1cbf58f7cbf59b0c8288e3946da4aa32073ac69fb815c3353208fb9cc385f1` with the versions above. Keep generated extracts and review reports local.

## Lineage and matching

Of 194 distinct primary strings, five do not appear verbatim among bundled primary road names. Spelling, language, clipping and snapshot differences can explain differences. The map prefers `name:en`. All 1,841 source records identify OpenStreetMap, version `2026-12-05`, ODbL-1.0: 1,412 root records and 429 `/routes` records. Compare only root `wID@version` references to map way IDs, ignoring version and counting each way once. Of 524 distinct referenced ways, 491 occur in the map, including 21 with an unnamed row. All 16 segments touching those 21 IDs reference multiple ways; a segment name cannot safely be assigned to each component. Root lineage is not a name-specific survey.

For the spatial check, use `tools/road_match.py` from [#68 at d0e999c](https://github.com/amitrathi2040/devudrive/blob/d0e999c4b6070ce3aae21ee6f37fa8aedd4483fc/tools/road_match.py) with the map above. The matcher is a separate draft; it is not required for extraction. The diagram uses Pillow 9.4.0 and Arial on macOS.

```sh
python3 -B tools/road_match.py tools/overture.geojson tools/overture-review.json
python3 -B tools/overture_review.py tools/overture-review.json docs/review/overture/outcomes.jpg
```

![Matcher outcomes and top-ranked name comparisons](review/overture/outcomes.jpg)

The only `review` already had the same name. Of 1,099 first-ranked rows including ties and holds, all had a way ID in the incoming root lineage. The four distinct unnamed targets, four conflicts and eleven possible aliases were all held. Unknown layers trigger holds; do not default to ground to increase acceptance. ID agreement cannot establish direction, correct carriageway, or a false-match rate on parallel roads. Seek independent public evidence for the four unnamed targets (#64, #67); retain unknown labels meanwhile (#60).

## Rights and sources

© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [Overture Maps Foundation](https://overturemaps.org/). [Overture’s transportation attribution](https://docs.overturemaps.org/attribution/#transportation) lists OSM and data from TomTom under the theme’s [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The export carries the theme credit; no sampled record indicated TomTom as an independent name source. See the [segment schema](https://docs.overturemaps.org/schema/reference/transportation/segment/). Preserve notices and license links; public derivative databases require ODbL share-alike and access to the derivative database or qualifying changes. This review publishes aggregate results only.
