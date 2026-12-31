# Map pipeline and build decision (#14)

**Keep the static Three.js build and one reviewed map snapshot. Defer TypeScript and Vite.**
At `981ae87`, `public/kachiguda.json` is 8,427,767 bytes against a strict
25,000,000-byte limit in [the checker](../tools/check.cjs). That leaves room
for the current extract, but says nothing about phone memory or frame time.
See [#78](https://github.com/amitrathi2040/devudrive/issues/78) for the separate
gameplay study. The comparison below uses documented engineering constraints.

## Where to spend the work

| Choice | Ride Hyderabad [contracts](https://github.com/Saimanish123/ride-hyderabad/blob/400e37ef998725162c820fb6640ff66b40f12628/docs/CONTRACTS.md) | Devu Drive decision |
| --- | --- | --- |
| Preprocessing | Ground and building bakes move geometry work offline. Rebuilding the road graph can invalidate dependent edge numbers. | Keep [Python preprocessing](../tools/kachiguda.py) for geometry, road triangles and coverage. Regenerate a candidate separately and compare IDs, coordinates and coverage before replacing the snapshot. Baking more meshes could reduce browser work but adds bytes and dependent rebuilds. |
| Streaming | Systems activate and retire 256 m tiles; buildings also have a combined pack. Tile activation need not mean a network request per tile. | [The game](../public/index.html) fetches and parses the full extract once, then `buildStreets` disposes and rebuilds nearby objects. This avoids mid-ride network gaps at the cost of initial parse and retained data. The 200 m coverage grid is an audit, not a download manifest. |
| Asset budgets | Separate first-ride, draw-call and upload targets include 22 MB before riding and 2 MB uploaded per riding frame. These are reference targets, not phone results. | Keep the raw JSON cap. Measure cold transfer including libraries, time to first control, peak memory, draw calls and p95 frame time on the same desktop and real phone over the station approach. Compare three cold runs per version. Reject a regression until explained and approved; count decoded textures and portable file size separately. |

If the next extract would breach the cap or profiling shows stalls, try a
local spatial index first. If transfer dominates, prototype versioned static
tiles with a shared road graph. Prefetch neighbours, deduplicate crossing
features by stable ID, and evict distant geometry. Test reversal at a seam
and a missing tile: retain the last valid surface and pause before unknown
ground. Keep a complete pack for portable use. Splitting files must not
silently bypass the aggregate budget.

## Rights before adding an input

Use the pinned [upstream licensing inventory](https://github.com/Saimanish123/ride-hyderabad/blob/400e37ef998725162c820fb6640ff66b40f12628/LICENSING.md)
and [local credits](../README.md#map-and-privacy-notes) separately. This assessment imports no assets.

- **Code:** Upstream code is AGPL-3.0-or-later. A modified network service would need to offer corresponding source to its users. Keep implementations independent. For a bundled export retain Three.js (MIT), MapLibre GL JS (BSD-3-Clause) and applicable dependency and embedded component notices; check the exact versions before distribution.
- **Images:** Upstream project art is CC BY 4.0 where identified; third-party textures have individual terms. Verify each author's source, permitted edits, distribution and credit. For the [two local Commons photos](../README.md#neighborhood-coverage), retain author, source and CC BY-SA 3.0 links, mark changes and share adaptations alike. Exclude unverified imagery from both outputs.
- **Data:** Both projects identify ODbL 1.0 city data. Keep OpenStreetMap contributor credit and licence visible in both outputs, including for embedded routes and outlines. Offer publicly used adapted databases under ODbL with access to the data or required changes. Check every additional source's provenance and compatibility before combining; a database licence does not clear restricted imagery or permit bulk caching of hosted tiles.

## Compatibility gates and rollback

The reference [build](https://github.com/Saimanish123/ride-hyderabad/blob/400e37ef998725162c820fb6640ff66b40f12628/package.json)
uses TypeScript and a Vite build plus packing step. Typed boundaries could catch
map schema drift, but Vite alone does not type-check. Module chunks would break
the current preview allowlist and escape inline script checks. If schema defects
recur, first check a pure map decoder with JSDoc and `tsc --noEmit` on fixtures.
Only then consider converting that module and trialling a pinned Vite build in
parallel. Keep generated output separate until all gates pass:

1. Record the last green main SHA, input versions, file hashes and size/performance baseline. Run `node --check preview.cjs` and `node tools/check.cjs` on baseline and candidate. Check generated scripts too; require equivalent decoded records, credits and IDs.
2. Run `node preview.cjs` on port 4387. Check `/`, `/kachiguda.json` and `/version`, including reload after either file changes. Serve `public/` independently without a build server. Require relative paths, no missing chunks, and the same two-file contract for [static publishing](../.github/workflows/site.yml).
3. On desktop keyboard and phone touch, start Explore, steer and brake, open the map and resume at the same position. Repeat a short Learn/Test route in both directions. Check saved settings, attribution, console errors and blocked CDN behaviour against baseline.
4. Require a separate single HTML export with inline classic JS, styles, notices and map data. Open via `file://` with networking blocked in Chromium, Firefox and WebKit; verify Explore movement, braking and audio without chunk fetches. Identify online-only search, routing and tiles. Main's HTTP page is not that export; [#18](https://github.com/amitrathi2040/devudrive/issues/18) tracks the rehearsal. Establish parity before switching tools.

On failure, stop the switch and discard candidate output. Keep tooling changes
in a reversible PR separate from data refreshes. If already shipped, revert
that change by PR, restoring the previous preview, checker, export recipe and
publish configuration together. Recreate the known-good HTML/map pair, compare
hashes and rerun the gates. Use the [shared release queue](https://github.com/amitrathi2040/devudrive/issues/91);
verify the production job, live bytes against the approved revert and a clean
Explore start. Record the SHA, result and any remaining failures there.
