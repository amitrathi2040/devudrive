# Everyday surface wear — estimates (#22)

The local OpenStreetMap extract (© OpenStreetMap contributors, ODbL) supplies the road geometry. All repair shapes, ages, dust, grate and cover positions, small paper scraps and paint wear are original procedural estimates. They describe neither observed conditions nor hazards. Way, segment, side and sample index seed the variation. Sill runoff and paint loss are baked into the fallback wall atlas; reviewed wall images have a separate material and bypass it.

Within 68 m of the district build centre the existing seam pass emits flat quads into one mesh sharing a 512×256 atlas (~0.67 MiB RGBA with mipmaps). No collision shapes, extra lights or per-frame placement. Patches and covers are restricted to roads under 7 m, offset from the centre, away from segment ends and other roads. Short segments can have little wear.

## Chrome 159 comparison with 47105e3

Run `node tools/street-wear.cjs 47105e3 [output-directory]` with Chrome and playwright-core. Matched forward camera game canvases without HUD, on two unnamed residential ways. Pixel 7 is Chrome emulation, not hardware. Build time is the median of seven warm district rebuilds in one run, not frame time. Scene totals can vary with simulation state. The last two columns isolate the layer by hiding it and rendering the same frozen scene again; pixels count summed absolute RGB changes over 24 before JPEG encoding.

| Way / canvas | Build ms main → PR | Draws main → PR | Layer draws / triangles | Changed pixels |
|---|---:|---:|---:|---:|
| 28110958 desktop 1280×800 | 59.9 → 61.6 | 58 → 59 | 1 / 566 | 20,771 |
| 142301215 desktop 1280×800 | 73.1 → 75.9 | 85 → 88 | 1 / 758 | 53,220 |
| 28110958 phone 515×1048 | 61.1 → 67.1 | 56 → 57 | 1 / 566 | 4,569 |
| 142301215 phone 515×1048 | 77.7 → 79.0 | 78 → 81 | 1 / 758 | 16,711 |

Review the cover and seam on 28110958, the patch on 142301215 and runoff beneath windows. These samples do not establish ward-wide density, physical phone performance or recognition. Rights-cleared dated ordinary-lane images and independent label-free comparison are still needed to calibrate prevalence, material and scale.
