# Kachiguda Station Road: two sightlines, one mapped block (#6)

The [mandir committee](https://www.shyammandirkachiguda.com/) gives Veeranna Gutta opposite Kachiguda Railway Station and reserves rights. [AllMandir](https://allmandir.com/temple/hanuman-temple-hyderabad-telangana-in-8bd6cc79) lists Hanuman Temple on Kachiguda Station Road. This directory may share map sources. Neither establishes a specific street door. No dated, reusable approach photographs were verified or copied.

The 2026-12-31 08:36 UTC extract (© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL) associates [Shree Shyam Baba Mandir](https://www.openstreetmap.org/node/2447311750) and [Hanuman Temple](https://www.openstreetmap.org/node/2447312068) with [way 351125336](https://www.openstreetmap.org/way/351125336). The second pin is about 43 m east and 27 m north of the first. These are worship points, not surveyed entrances. Shared access, separate gates and visibility from the road remain open questions.

## Repeat the comparison

From the root with Node 22+, Chrome, resolvable `playwright-core` and network for the game's libraries, run `node docs/temple-check.cjs`. Add `--write` to replace the two synthetic JPEG sheets. The script uses a temporary loopback port, fresh seeded contexts, baked geometry, hidden traffic fleet and only WebGL pixels. It checks road vertices, pin associations, walking camera, browser errors, blank and duplicate frames. It prints longitude/latitude, heading clockwise from north and pitch in radians, and vertical FOV in degrees. Record the game revision and extract timestamp with each comparison.

Compare [before](review/temples/before.jpg) and [after](review/temples/after.jpg) canvas text suppression **on the same game build**. Each cell is 720 × 405 at 1.62 m. Rows move east to west along [Station Road](https://www.openstreetmap.org/way/238196322); columns face Shyam and Hanuman respectively. These are virtual road positions, not walking directions. To extend the sweep add reviewed extract vertices to `stops`; retain the same order across revisions.

On `a3abaf2`, Chrome 159.0.8154.113, row 3 left shows the illustrative striped tower; right shows a generic doorway whose name disappears. In row 4 the Shyam model dominates even when aiming at Hanuman. A pin bearing can miss a door. Neither the tower nor the generated door is verified.

## Evidence needed before changing geometry

For each cell record reference URL, creator, reuse licence, capture date, camera offset and heading difference. Match the median, corners and neighboring frontage first. Mark approach, entrance position, facade, colours and roofline separately as **match / mismatch / obscured / unknown**; leave unresolved features unknown. Distinguish temporary decorations from permanent features. Keep private images out of GitHub.

For #13, only after identifying the real entrances, crop individual cells from the text-free sheet, check for leaked names and shuffle without the key. Ask independent reviewers which place they see, allowing both, neither and unknown. Score against visible verified features, not the camera target. Report aggregate correct / attempted per temple including unknowns and note confusions. No recognition trial has been run.
