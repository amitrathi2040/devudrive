# Reviewing Kachiguda road candidates (#64)

From the repository root, with Python 3.11+ and Shapely 2.2.0 in `../geo`, save the #62 Overture candidate export as `overture.geojson` and run:

```sh
PYTHONPATH=../geo python3 -B tools/road_match.py overture.geojson road-review.json
PYTHONPATH=../geo python3 -B tools/road_match_test.py -v
PYTHONPATH=../geo python3 -B tools/road_match_eval.py
```

Use a fresh output path each time. The importer reads `public/kachiguda.json` and writes an exclusive-create review report. It does not fetch Overture, infer rights or apply edits. The input is an RFC 7946 FeatureCollection without a `crs` member. Supply 2D LineStrings in WGS84 longitude, latitude order; use **properties** `id` (integer or string), `name`, `source`, `license`, `observed_at` (ISO date or timestamp), `road_class` (map vocabulary), `layer` (signed integer or integer string), `source_url` (HTTP/S), and optional `lineage` (JSON). Keep original upstream IDs, release, attribution and license evidence in lineage. Leave unknowns null rather than inventing values. Use public evidence only; the report repeats these fields.

## Reading a report

Use both SHA-256 hashes to recover the exact inputs. `feature` and `row` are zero-based offsets in those inputs. A way ID alone can identify several clipped road rows. Records remain separate even for duplicate source IDs or competing names for one row. Compare all proposals for that row before deciding. `review` means inspect the geometry, carriageway, signs, language, date, rights and upstream independence manually. Overture may reuse OSM; count such overlap separately. Never treat a score as permission or a verified name.

* The map uses decimetres with positive y south. The importer uses the bake's origin, east scale and 111195 m/degree north. It samples 5–512 incoming interval midpoints (roughly every 4 m) and queries nearby lines with a Shapely spatial index.
* A sample needs an interior projection within 8 m and local tangents within 25° ignoring direction (±3 m around each point). `support` is the passing fraction. `score` averages absolute tangent cosine × (1 − distance in metres / 12) over all samples, with failures worth zero. These are heuristic thresholds, not probabilities. Require ≥75% support, ≥12 supported metres and ≥0.55 score. Counts under `rejected` explain nearby exclusions; an empty count with `unmatched` means nothing nearby.
* Explicit layer differences exclude a row. Ordinary untagged map roads default to ground; bridges and tunnels without a level stay uncertain. A top-two gap ≤0.12 is `ambiguous`. Otherwise missing/invalid metadata, repeated source ID, level uncertainty, class difference or conflicting name puts the best proposal on `hold`. Inspect flags and invalid fields even for ambiguous records. Invalid lines get `invalid_geometry`.
* Names never increase rank. `possible_alias` compares normalized case, whitespace, periods, Rd/St expansions and the map's Telugu name. These guesses can be wrong. Short segments, sharp bends, long lines spanning many rows and offset parallel roads can fail; no stitching or one-to-one assignment is attempted.

## Public holdout

© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0. Map SHA-256 `02fbb3ed063b740cb7244cfb964ceec96d4d831ee1ff43c2222abfe739107744`. The evaluator masks all 472 nonempty primary names among 3,465 rows in memory. It round-trips each through WGS84 with original class, snapshot timestamp and layer (default 0). A correct result requires `review` and the exact original row. Wrong means another row reached `review`; holds and ties are abstentions.

| Control | Correct | Wrong | Ambiguous | Hold | Unmatched |
|---|---:|---:|---:|---:|---:|
| Same geometry | 420 | 0 | 0 | 3 | 49 |
| Reversed, shifted 2 m east | 419 | 0 | 1 | 3 | 49 |
| Same shift and reversal, all rows of expected way excluded per query | 0 | 4 | 0 | 2 | 466 |

Recovery was 89.0% and 88.8%; missing-way false proposals were 4/472 (0.85%). A neighboring line can look convincing when the real target is absent. These are same-source controls with synthetic perturbations. **Zero independently verified additions**; coverage gain on the 2,993 unnamed rows remains unmeasured. For #62 report distinct previously unnamed targets with independent, rights-cleared evidence separately from aliases, conflicts, repeated rows and OSM-derived matches.

To regenerate the [graphic](review/matching/controls.jpg), append `--graphic fresh.jpg` to the evaluator command (Pillow 9.4 and macOS Arial).
