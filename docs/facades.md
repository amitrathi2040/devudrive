# One Kachiguda wall from a reviewed image

[Source audit](street-sources.md) · [example job](review/facades/job.json) · [output manifest](review/facades/result/manifest.json)

![Synthetic input with converging edges](review/facades/before.jpg)
![Rectified texture, with the three bays in their original order](review/facades/result/wall.jpg)

The artwork is fictional (CC0). The camera, 5 m height and correspondence are invented. Only the outline is from the [pack](../public/kachiguda.json): © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0. Way 356505638, edge 3 is about 12.45 m wide in that projection. Neither the shop count nor appearance is evidence about that building.

## Reproduce offline

From the repository root with Python 3.11, Pillow 9.4, NumPy 2.4 and Shapely 2.2 available, choose a fresh working directory:

```sh
python3 -B tools/facade_demo.py facade-example
python3 -B tools/facade.py facade-example/job.json facade-example/before.jpg facade-example/result
python3 -B tools/facade_test.py -v
```

The second command is the general CLI: `JOB.json IMAGE NEW_DIRECTORY`. Each run handles one whole planar wall. A validation failure exits nonzero before creating the directory. Only consume complete bundles with matching hashes. JPEG bytes can differ across encoders.

## Intake for a real image

Start a new record using the example's field names. **Reset every review flag to false**. Never run the generator on a photo. Keep originals and working records outside Git. All fields in the resulting manifest, including the camera location, must be suitable for public release.

1. Use only an individually reviewed public Wikimedia Commons file. Set `source.kind` to `commons-photo`, `item` to its `https://commons.wikimedia.org/wiki/File:…jpg` (or `.jpeg`/`.png`) page, `author` to the required public credit, `date` to capture day `YYYY-MM-DD`, `notices` to the title, copyright, disclaimer and other required notices, and `license` to `CC0-1.0` or `CC-BY-4.0`. Compare the file revision, author, date and license against the page and retain review evidence. Record lowercase SHA-256 of the exact input bytes. The digest detects substitution after review; the offline tool cannot authenticate a declaration or contact Commons.
2. Set `sourceAndLicense`, `commercialAdaptation`, `redistribution` and `depictedRights` true only after checking those permissions, including artwork and provider terms. Reject uncertain rights, restricted providers, NC, ND and unresolved ShareAlike workflows. Check `privacy` only for a public frontage free of people, plates, personal addresses, identifiers or private details. Use opaque, flattened RGB or grayscale JPEG/PNG (≤40 MP); check surrounding pixels too because bicubic sampling touches neighbours. Inspect the final crop. Metadata removal is not redaction.
3. Confirm `packTimestamp`, numeric OSM `way`, zero-based `edge` and exact consecutive `edgeDm` from its closed ring. `camera` is `[WGS84 longitude, latitude, clockwise degrees from true north]`. The camera must be within pack bounds, on the exterior side, outside the footprint, 1–50 m from the midpoint with heading within 20° of its bearing. These are screening thresholds, not measured uncertainty. Independently compare visible corners, neighbours and direction before checking `wallMatch`; check `flatAndUnobstructed` only after ruling out occlusions, setbacks and significant lens distortion. No automated visibility, GPS authentication or held-out survey check.
4. Mark `cornersPx` in the EXIF-oriented image **top left, top right, bottom right, bottom left** as viewed outside (pixel boundaries, origin upper left, x right, y down). Supply full `heightM` and `heightBasis` (`estimated` or `measured`; retain survey evidence for the latter). Four points determine a homography exactly; they do not independently verify scale. Use a separate check point before field adoption.

## Runtime handoff: `devudrive.facade/1`

Read `manifest.json` beside `wall.jpg`. Reject synthetic records for field use. Match `wall.packTimestamp`, `wall.way`, `wall.edge` and `wall.edgeDm` against the live pack; fall back to procedural walls on any mismatch. `wall.leftDm` and `wall.rightDm` are exterior-view left and right in pack east/south decimetres, possibly reversed from ring order. For distance `s` metres from left toward right and height `z` above ground, use `(u,v) = (s / wall.widthM, 1 - z / wall.heightM)` with upper-left texture origin. `texture.uvTL_TR_BR_BL` lists the four corners. Clamp to edge. `texture.file` is a relative RGB JPEG, `texture.sizePx` is `[width,height]` at up to 64 px/m capped at 2048 on the long side, `texture.sha256` hashes encoded bytes.

Keep `source`, `licenseUrl`, `changes` and `wall.credit`/`wall.copyright` with the asset. The game lists these under **Landmark photos · add a shop**, including the capture date and height basis. Image licensing is separate from the outline database; follow [ODbL obligations](street-sources.md) for derived data.

### Publishing a reviewed bundle

After the intake above, copy only the resulting pair to `public/facades/<way>-<edge>/` and add the literal `"<way>-<edge>"` to `reviewedWallIds` in `public/index.html` in the same review. Use ordinary local buildings, not custom landmark models. Review the original digest offline; the browser checks the derivative digest, dimensions and registration, not the truth of provider declarations. Use HTTPS or localhost (`node preview.cjs`) for Web Crypto. Reload after changing assets.

The list ships empty: zero field photos in this pipeline. The pack loads independently; missing, synthetic, stale or invalid bundles retain procedural rendering. An accepted edge replaces its generated wall and details. The roof and other edges share its height to keep the building closed; conflicting accepted heights or disagreement with a nonzero pack height prevent substitution. Re-review after a pack refresh. This small pilot caches listed textures for the page lifetime; ward-scale streaming and independent recognition are outstanding.

Run `node tools/wall-check.cjs` with `playwright-core` and Chrome. `--images` regenerates the [desktop and phone captures](review/wall-runtime/). The test rejects the synthetic example first, then mocks provider metadata only inside intercepted browser requests to exercise rendering. The fictional CC0 art, camera and height are **not evidence**. The test fixes the viewpoint and omits separate photo planes; no example is served from `public/`.
