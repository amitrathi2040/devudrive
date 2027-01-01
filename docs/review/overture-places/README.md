# Kachiguda planner coverage · #22

On 2027-01-01 the [Overture Places](https://docs.overturemaps.org/guides/places/) 2026-12-16.0 scan found **two additional searchable branches**. Both are in previously covered cells. There are still 113 cells without a directory point. This measures the full rectangular pack, including edge cells, not ward or lane coverage.

| Measure | Count |
| --- | ---: |
| Directory before → after | 831 → 833 |
| 200 m cells with directory entries | 271 / 384 |
| Cells with any Places records | 367 / 384 |
| Places points within exact bounds | 12,559 |
| Explicit `open` across all categories | 10 |
| Allowed public category pairs with confidence ≥ 0.95, any status | 10 |
| Of those, no nearby base name match | 6 |
| Allowed, high confidence **and** explicitly open | 3 |
| Eligible after source and brand checks | 3 |
| Existing match within 150 m / new entries | 1 / 2 |

[Cell CSV](cells.csv) uses `floor(metres / 200)` east (`x`) and south (`z`) from the pack origin. `directory` counts named places, manual landmarks and named buildings from the actual `localDirectory` at b7f51f4 (pack timestamp 2026-12-31T08:36:07Z), excluding this generated supplement. `scanned` and `open` are all-category counts only. `public_high` and `unmatched_high` are review counts before status, rights and brand filtering; unmatched compares source names with base names and aliases, not distinct businesses. `public_open` is the intersection, `eligible` precedes deduplication, `duplicate` includes earlier accepted points, `added` is the new planner count, and `empty_after` flags zero directory entries after addition. Gaps are not proof of missing businesses.

## Replay from the repository root

Python 3.11, requests, PyArrow (tested 11.0.0 with NumPy 1.x), Shapely 2 for the shared `overture` reader, and Node 22. Chrome and playwright-core are only needed for browser checks.

```sh
python3 -B tools/overture_places_test.py                 # offline synthetic fixtures
python3 -B tools/overture_places.py                      # aggregate scan only
python3 -B tools/overture_places.py --check              # replay and compare CSV + planner
python3 -B tools/overture_places.py --release 2026-12-16.0 --write
node tools/overture_places_browser.cjs --capture b7f51f4
node tools/local-places.cjs
node --check preview.cjs && node tools/check.cjs
```

The release must still be hosted on Overture's [public S3 bucket](https://registry.opendata.aws/overture/). Recheck the schema, eligibility, credits and generated diff before publishing a refresh. The reader caps the listing at 64 files and range reads at 512 MiB. This replay fetched 53,663,732 Parquet bytes across 16 files. It prunes row groups by extrema then checks WKB points, not rounded bbox corners. No names or user queries are sent to the provider. No raw extract, addresses, personal profiles, contact fields or rejected records are written. The baseline uses only the bundled pack and script, not browser storage.

The allowlist pairs broad and specific restaurant, retail or coffee categories. Unknown status fails. Base and explicit open-status provenance must be dated within 90 days of release. Only supported CDLA sources pass, including all field overrides. Publish only structured brand names confirmed by two eligible same-category records more than 150 m apart. Other matching branches can contribute a point but never a free-text suffix. Normalize punctuation/case and compare identical names or contained forms of five or more characters within 150 m, highest confidence first. This can miss alternate spellings or conflate nearby branches. The narrow rules also miss independent stores and most unknown-status records.

Data from Meta and PinMeTo via Overture Maps Foundation. [Attribution](https://docs.overturemaps.org/attribution/) · [CDLA Permissive 2.0](../../../public/CDLA-Permissive-2.0.txt). Each generated entry records its ID, release, confidence, point and status sources and dates. These are reported locations, not verified entrances, business hours, building identities or evidence of current operation. The planner uses them for local search and labels only. Chrome screenshots show the planner scrolled to results with the underlying map hidden for privacy. Phone views are emulated, not physical-device tests.
