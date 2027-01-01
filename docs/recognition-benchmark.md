# Street recognition benchmark · #13

**Status:** The [standalone kit](https://calm-meadow-00b30ae00.3.azurestaticapps.net/recognition/) has a synthetic rehearsal and a separate scored photo round. The repository contains no reviewed photo pack. Without one, there is no real-world score; a rendering check or a successful rehearsal cannot pass [#13](https://github.com/amitrathi2040/devudrive/issues/13). On a checkout, run `node preview.cjs` and open http://127.0.0.1:4387/recognition/.

## Parent script

Run one round per consenting participant, one at a time. Skip or stop without penalty. The project provides the reference pack; do not ask families to find photos or go into traffic.

1. Open the kit, expand **Adult setup**, then load the reviewed manifest and its photos. Press **Start photo benchmark**. Keep the answer key and file names out of view. On a real laptop, phone and tablet, separately check that scenes load, image details are legible and the choices respond; do not repeat a participant's scored round just to test another device.
2. Read: “Look at these streets in the game. You don’t need to read or name anything. Look at the walls, the shape of the buildings, and where the side streets open.” Let the participant study each view.
3. In matching, ask: “Which photo shows the same street? It may be seen from a different approach. What helped you tell?” Pointing or describing a cue counts; select one optional cue if appropriate. Offer **Unsure** without coaching. Don't reveal answers or scores mid-round.
4. Run the same pack with at least two participants on the same browser and origin. Export the aggregate JSON only after everyone finishes. Report the group counts and common confusions, not names, individual results, ages, home/school details, or photos. Keep the JSON local or share it privately with the owner; the issue needs aggregate counts only. Keep browser/device notes at the layout level (e.g. “phone photo was hard to see”), not tied to a participant.

**Pass rule.** For this public sample set only: at least two independent first rounds, all 14 views supported and attempted in each round, and each round has at least **5/6 corridor**, **5/6 ordinary**, and **1/2 reverse** correct. The two reverse views are included in the corridor/ordinary totals. The two prominent station views are reported separately and never rescue a low street score. Unsure counts as attempted but not correct; unverified is not attempted and blocks a pass. No second attempt replaces a first-round result. This is a project gate, not a statistical estimate, area-wide recognition, or readiness for independent travel.

## Preparing a held-out reference pack (project team)

Use dated, geolocated, rights-cleared photos from public approaches. For each target choose a comparably framed, roughly eye-height view of the same street, from a nearby or reverse approach as specified, plus two plausible photos of nearby different streets. Record the camera pose, source, attribution and rights for all three; note pose differences and what is uncertain. Try to match camera height (game: 1.62 m), direction and field of view without copying a frame or training on the same photo. Retain valid credits and any required license notices; exclude photos with unavoidable identifying details, visible street/destination names that reveal an answer, or rights that prohibit the use. Strip metadata and do not publish the pack or import provider screenshots without permission. Mark unsupported slots unverified rather than substituting a different road. See [source findings](provider-coverage.md) and [#166](https://github.com/amitrathi2040/devudrive/issues/166) for the independent evidence work.

Use a local UTF-8 `.json` manifest of this form. `answer` is zero-based; option 0 here is the correct reference. The following example uses placeholder filenames and is not a reviewed pack. The key never appears during matching. Include other supported view IDs in `items`, and omit unverified ones. Allowed images: JPEG, PNG or WebP, up to 5 MB each, simple ASCII basenames. `reviewed: true` is the project reviewer's attestation, not an automated determination of rights or alignment.

```json
{
  "benchmark": "station-500-v1",
  "reviewed": true,
  "items": {
    "100m-out": {
      "answer": 0,
      "options": [
        {"file":"A.jpg","source":"Public source record","credit":"Creator and notices","rights":"Licence or written grant","date":"2026-12-01","pose":"Location, heading, height and pose difference"},
        {"file":"B.jpg","source":"Public source record","credit":"Creator and notices","rights":"Licence or written grant","date":"2026-12-01","pose":"Comparable nearby alternative"},
        {"file":"C.jpg","source":"Public source record","credit":"Creator and notices","rights":"Licence or written grant","date":"2026-12-01","pose":"Comparable nearby alternative"}
      ]
    }
  }
}
```

The export groups completed rounds by the exact pack digest, with per-segment counts of correct, incorrect, unsure and unverified, aggregate choice counts (manifest options 0–2, not shuffled display order), and predefined cue counts. It omits file names, images, the answer key, photo metadata, free text, timestamps, identity and device information. Use the kept manifest to interpret confused alternatives and retain public source and mismatch notes separately. Export and clear the previous local results before changing packs.

### Sample poses

These are simulator positions, not surveyed photo matches or routes to walk. Bearings are degrees clockwise from north. The frames came from `b5c44c9`, Ward 80 map snapshot `2026-12-31T08:36:07Z`, © OpenStreetMap contributors (ODbL). Capture with `node tools/street-check.cjs recognition` in Chrome; see [capture method](street-check.md). The renderer freezes camera and sky, suppresses canvas lettering and exports street pixels only. No photo references are part of these assets.

| Group | View ID | Longitude, latitude | Bearing |
| --- | --- | --- | ---: |
| Landmark | `0m-out` | 78.498936, 17.389360 | 248.5 |
| Landmark | `0m-back` | 78.498936, 17.389360 | 68.5 |
| Corridor | `100m-out` | 78.498056, 17.389343 | 258.5 |
| Corridor | `200m-out` | 78.497129, 17.389427 | 283.9 |
| Corridor | `300m-out` | 78.496205, 17.389601 | 280.6 |
| Corridor | `400m-out` | 78.495273, 17.389736 | 278.5 |
| Corridor | `500m-out` | 78.494343, 17.389882 | 279.9 |
| Corridor / reverse | `300m-back` | 78.496205, 17.389601 | 100.6 |
| Ordinary | `way-28110954` | 78.490137, 17.388834 | 184.8 |
| Ordinary | `way-28110959` | 78.491370, 17.389479 | 115.3 |
| Ordinary / reverse | `way-28110959-back` | 78.491370, 17.389479 | 295.3 |
| Ordinary | `way-281764070` | 78.491480, 17.389900 | 189.5 |
| Ordinary | `ward-28110312` | 78.499495, 17.393104 | 113.3 |
| Ordinary | `ward-142301215` | 78.492600, 17.384281 | 264.7 |
