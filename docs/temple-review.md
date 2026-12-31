# Kachiguda Station Road: two sightlines, one mapped block (#6)

The [mandir committee](https://www.shyammandirkachiguda.com/) gives Veeranna Gutta opposite Kachiguda Railway Station and reserves rights. [AllMandir](https://allmandir.com/temple/hanuman-temple-hyderabad-telangana-in-8bd6cc79) lists Hanuman Temple on Kachiguda Station Road. This directory may share map sources. Neither establishes a specific street door.

The Commons [entrance steps photograph](https://commons.wikimedia.org/wiki/File:శ్రీ_శ్యామ్_బాబా_మందిర్,_కాచిగూడ,_ఆలయ_ప్రవేశ_ద్వారం_మెట్ల_దగ్గర.jpg) by Mouryan (14 February 2024, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)) shows covered steps and handrails from inside the entrance area. [Khadku's 28 June 2012 photograph](https://commons.wikimedia.org/wiki/File:Shyam_Temple,_Hyderabad.jpg) ([CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)) shows an interior shrine. Neither shows where the public street meets the site, what the street-facing facade or roofline looks like, or whether Hanuman has a separate entrance. No dated, reusable street-level view of either entrance was established; neither photograph is embedded in the game.

The 2026-12-31 08:36 UTC extract (© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL) associates [Shree Shyam Baba Mandir](https://www.openstreetmap.org/node/2447311750) and [Hanuman Temple](https://www.openstreetmap.org/node/2447312068) with [way 351125336](https://www.openstreetmap.org/way/351125336). The second pin is about 43 m east and 27 m north of the first. These are worship points, not surveyed entrances. Shared access, separate gates and visibility from the road remain open questions.

The scene keeps both places as mapped pins within an estimated generic shell, not as named street entrances. The earlier version rendered a striped tower beside the Shyam pin and attached a Hanuman nameboard to a procedurally selected wall. The sources do not support either placement or the tower design. The shared block also does not receive estimated shops.

## Repeat the comparison

From the root with Node 22+, Chrome, resolvable `playwright-core` and network for the game's libraries, run `node docs/temple-check.cjs`. Add `--compare 7fb70dc` to save a label-free, before-and-after comparison across revisions. The script uses a temporary loopback port, seeded contexts, baked geometry, hidden traffic fleet and no external photo pixels. It checks road vertices, pin associations, the shared outline, absence of named street geometry, walking camera, browser errors, and blank or duplicate frames. It prints longitude/latitude, heading clockwise from north and pitch in radians, and vertical FOV in degrees.

Compare [street before](review/temples/street-before.jpg) and [street after](review/temples/street-after.jpg). Each cell is 720 × 405 at 1.62 m. Rows move east to west along [Station Road](https://www.openstreetmap.org/way/238196322); columns face Shyam and Hanuman respectively. In rows 3 and 4 the invented tower is gone; a camera aimed at a pin is not necessarily aimed at a door. The earlier [labelled](review/temples/before.jpg) and [label-free](review/temples/after.jpg) views from the same `a3abaf2` build are retained as historical evidence.

## Evidence needed before changing geometry

For each cell record reference URL, creator, reuse licence, capture date, camera offset and heading difference. Match the median, corners and neighboring frontage first. Mark approach, entrance position, facade, colours and roofline separately as **match / mismatch / obscured / unknown**; leave unresolved features unknown. Distinguish temporary decorations from permanent features. Keep private images out of GitHub.

For #13, only after identifying the real entrances, crop individual cells from the text-free sheet, check for leaked names and shuffle without the key. Ask independent reviewers which place they see, allowing both, neither and unknown. Score against visible verified features, not the camera target. Report aggregate correct / attempted per temple including unknowns and note confusions. No recognition trial has been run.
