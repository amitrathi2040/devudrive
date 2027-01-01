# Kachiguda block height evidence · 1 January 2027

**Use for comparing broad areas only.** Google's 2023 model has a signal in all four sampled streets and the station corridor. It cannot establish which frontage is taller, identify a roof, supply floors or verify the current skyline. No independent local height measurements were available. For #53, prioritize dated street views at the junction of ways 281764070 and 28110959 (see #166) before considering any geometry. Recognition (#13) remains untested.

![Observed sample counts and modeled height quartiles](output.png)

## What the counts mean

On `bfd0dee` (OSM snapshot 2026-12-31T08:36:07Z), sample the entire pack rectangle every 5 m starting 2.5 m east and south of its northwest corner in pack coordinates. Transform to UTM 44N and take the containing raster pixel, without interpolation. This is systematic sampling, not a census of raster pixels or buildings. Changing the grid phase can change the results. Count sites within 30 m of each centreline including round ends, matching `tools/street-sources.py` for the first 500 m along `stationMarket` from Kacheguda station. Corridors overlap; don't sum rows.

The two nearest unnamed residential ways at least 80 m long to [Chappal Bazaar node 2935028744](https://www.openstreetmap.org/node/2935028744) are 281764070 and 28110959 (98 and 307 m long). Parentheses show minimum point-to-line distance, not neighbourhood membership. The last two rows check the original #165 suggestions farther away.

* **NA**: either band missing (manifest sentinel −99 or nonfinite). None observed. **≤0**: present but nonpositive modeled height, including background/masked values. Neither category is evidence of open ground.
* **≥.5 / ≥.8**: positive heights passing two nested building-presence score cuts. Other positive values below .5 are excluded. These are sensitivity probes, not calibrated probabilities. Raising the cutoff drops pack support from 35.2% to 11.3%, station from 25.6% to 12.6%, and nearest lanes from 46.4% and 41.7% to 14.3% and 14.2%.
* **Q1 / Q2 / Q3**: 25th, median and 75th percentile of retained sites at .5, metres above ground. These describe spatial variation, not error bars. Larger roofs can contribute more sites; adjacent estimates are correlated. The station and both nearest lanes have overlapping middle ranges. Don't treat the median differences as reliable street distinctions.

## Replay

From the repository root in a fresh Python 3.11 environment:

```sh
python -m pip install numpy==2.4.6 shapely==2.2.0 pyproj==3.7.2 tifffile==2026.3.3 imagecodecs==2026.3.6
python -B tools/height_context.py
```

For the rendered table install Pillow 13.0.0 and use `--image docs/review/height-context/output.png` on macOS with Menlo. No account, key or Earth Engine client. The [provider manifest](https://storage.googleapis.com/open-buildings-temporal-data/v1/manifests/3b_EPSG_32644_2023_06_30.json) lists the four intersecting files (combine `uriPrefix` with source URI); generations are pinned in the script. Only TIFF headers and intersecting height and presence blocks via anonymous HTTP 206: **80,122,222 bytes** in this run. The tool rejects whole-file responses, missing coverage and unexpected layouts; 192 MiB range budget plus at most four 64 KiB headers. An unavailable generation requires a new review.

## Sources and limitations

* Adapted from Google [Open Buildings 2.5D Temporal v1](https://sites.research.google/gr/open-buildings/temporal/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) (ODbL also offered), using Copernicus Sentinel-2 imagery processed by ESA. [Sirko et al.](https://arxiv.org/abs/2310.11622). Annual inference centred on 30 June 2023, not a single capture. 0.5 m pixel spacing, roughly **4 m effective resolution**. Small adjoining roofs can blend, tall roofs can shift, occlusions and tile seams can distort estimates. The FAQ's 1.5 m mean absolute error comes from North America, Europe and Japan; it does not bound Hyderabad errors. Heights capped at 100 m. Geometry © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0.
* [EC JRC, Pesaresi & Politis, GHS-BUILT-H R2023A](https://doi.org/10.2905/85005901-3A49-48DD-9D19-6261354F56FE): [2018, 100 m cell averages, reuse with acknowledgement](https://developers.google.com/earth-engine/datasets/catalog/JRC_GHSL_P2023A_GHS_BUILT_H). A cell spans more than a corridor's width and can mix neighbouring blocks. Anonymous HEAD on the [candidate R7 C26 archive](https://jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/GHSL/GHS_BUILT_H_GLOBE_R2023A/GHS_BUILT_H_AGBH_E2018_GLOBE_R2023A_54009_100/V1-0/tiles/GHS_BUILT_H_AGBH_E2018_GLOBE_R2023A_54009_100_V1_0_R7_C26.zip) and GET on the product directory redirected to a [maintenance page](https://joint-research-centre.ec.europa.eu/temporary-unavailability-services_en) announcing unavailability until 4 January. Retry with `curl -IL` on the archive after service returns and verify the index before pulling data. **Access blocked** for all zones: archive existence, nodata encoding, local support and agreement unknown, not zero. No GHSL values used.
