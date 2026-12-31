# Kacheguda height evidence · #53

**No independent heights for any of the 33 candidate façades or 2,769 Ward 80 targets.** Every intersecting building in both feeds had a null `height`. There were no intersecting Overture parts. The sole positive `num_floors` record in the ward was sourced to the same OSM way already carrying levels in the map. Keep unknowns unknown; do not infer storeys from footprint area or treat the repeated tag as validation.

![Live audit summary](review/height-audit/output.png)

## What was counted

Map snapshot `2026-12-31T08:36:07Z` (base `981ae87`). Reuse the [street sample](street-sources.md): first 500 m of `stationMarket` from the station, buffered 30 m either side including round ends. All 34 intersecting packed outlines lack height/levels. The 33 targets are outlines with a qualifying street-facing edge, not observations of a visible wall. Separately use the packed Ward 80 polygon with holes: 2,768 unknown, one levels tag. Areas can overlap; never sum them.

| Area | Overture buildings by geometry source | OSM way ID shared with local sample | Microsoft direct records | Direct overlaps with targets |
|---|---|---:|---:|---:|
| Station | 35 OSM + 8 Google Open Buildings | 34 | 27 | 28/33 |
| Ward 80 | 2,779 OSM + 789 Google Open Buildings + 81 Microsoft ML Buildings | 2,769 | 1,365 | 2,579/2,769 |

Source polygons must intersect the zone after converting packed decimetres to longitude/latitude with the map's local scale. Count each target once per feed if its full outline (cleaned with buffer zero) shares positive area with any such polygon. Even slivers count; a single detection can span multiple outlines. These are screening counts, not one-to-one matches, precision, completeness or façade measurements. Overture buildings overlap all targets, largely because of shared OSM lineage. Way IDs ignore version suffixes. Prefer field-specific provenance over default feature sources. Do not add Microsoft detections to Overture as independent votes or assume the Google source is new relative to the earlier Google comparison.

Only finite positive numeric `height` (metres) and Overture `num_floors` qualify separately. Null, legacy −1 and zero are not evidence. Floors are not metres; roof height, offsets, underground counts and display levels are excluded. Microsoft estimates average above-ground height from imagery; footprint confidence is not height accuracy. Release dates do not date individual buildings. No raw features redistributed.

## Reproduce

Python 3.11 with Shapely 2, PyArrow, requests and Pillow (Arial for image output). From the repository root:

```sh
python3 -B tools/height_audit_test.py
python3 -B tools/height_audit.py
python3 -B tools/height_audit.py --live --image docs/review/height-audit/output.png
```

Only `--live` accesses public data, anonymously. The JSON counters omit unused categories (zero on a completed scan). An exception or incomplete scan is not evidence of absence. The image is written after all three scans.

* [Overture Buildings](https://docs.overturemaps.org/guides/buildings/) · [attribution](https://docs.overturemaps.org/attribution/) · Overture Maps Foundation, © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), Google Open Buildings, Microsoft ML Buildings. Respect ODbL 1.0 and upstream terms. Public S3 `overturemaps-us-west-2/release/2026-12-16.0/theme=buildings/`: 512 building files and one building_part file. Check complete listings, prune row groups using bbox statistics, then test geometries. 466,513,320 Parquet bytes under the shared 512 MiB cap. Older releases may expire.
* [Microsoft Global ML Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints) · [CDLA Permissive 2.0](https://cdla.dev/permissive-2-0/) · [dated index](https://bfppub.blob.core.windows.net/%24web/2026-11-12/dataset-links.csv), India zoom-9 quadkey `123301331`, upload 2026-11-12, ETag `0x8DF40FA4D69DFD0`. Both zones fit this tile. Streamed 56,851,426 compressed bytes (96 MiB compressed, 1 GiB expanded limits). Adjacent tiles not surveyed.

Next: seek dated, reusable elevation evidence or authorized block observations with control points. Independent label-free recognition (#13) remains outstanding.
