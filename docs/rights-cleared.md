# Rights-cleared street imagery and 3D · #53 · 2027-01-01

[#53](https://github.com/amitrathi2040/devudrive/issues/53) · samples as in [lane coverage](lane-coverage.md) (#166) and [provider coverage](provider-coverage.md) (#164): S = station 0–500 m, A = [way 281764070](https://www.openstreetmap.org/way/281764070), B = [way 28110959](https://www.openstreetmap.org/way/28110959).

## Result

- **No rights-cleared source supplies textured 3D or current facade imagery for ordinary Kachiguda lanes.** Geometry is cleared (OSM and its derivatives, ODbL). Heights exist only as block-level context at about 4 m resolution. Cleared photos cover the station building and forecourt, not the 500 m street or lanes A and B.
- **Commercial imagery (Google, Apple, Mappls) covers S and B but is viewing-only.** Cesium adds nothing cleared. See #164.
- **The only route to cleared lane imagery is a fresh, contributor-licensed capture** (CC BY-SA 4.0 or CC0), which is an owner decision (#150).
- **Prototype:** `tools/imagery_manifest.py` is a licence gate for any future imagery. It admits only reusable licences with creator, https permalink, capture date and position. It flags stale or heading-less entries and reports per-lane, per-direction coverage. The [example manifest](review/rights-cleared/manifest.json) holds four real Commons station photos; all pass, none falls on a sample line.

![Original register of sources by permitted use, with the gate's result for four real Commons photos](review/rights-cleared/register.png)

## Register

"Cleared" means the published licence allows adapted redistribution in a public browser game, with the stated duty. It is a technical reading, not legal advice.

| Source · licence | Geometry | Heights | Facade texture / reference | Coverage at S · A · B | Evidence |
|---|---|---|---|---|---|
| **OpenStreetMap** · ODbL 1.0 | **Cleared**, in game | 1 building with height in Ward 80 | None | Footprints on all three | [README](../README.md), #55 |
| **Overture Buildings** · ODbL | Repeats OSM IDs | All null | None | All three | #99 |
| **Microsoft footprints** · ODbL | Detections only | None | None | All three | #99 |
| **Google Open Buildings v3** · ODbL or CC BY 4.0 | Outline check only | None | None | S | #55 |
| **Open Buildings 2.5D Temporal** · CC BY 4.0 | — | **Block context only**, ~4 m effective, 2023 | None | All three, cannot rank frontages | #167/#169 |
| **Wikimedia Commons** · per-file CC | — | — | **Cleared** with attribution (ShareAlike where BY-SA) | Station building and forecourt; **0 on the S line, A or B** | #158, #151, #191, gate below |
| **Mapillary** · CC BY-SA 4.0 by default, registered app, logo and link | — | — | Licensable per frame through approved tools; **Dec 2017 only** | S both directions (2017); A junction only; B none | #166 / [lane coverage](lane-coverage.md) |
| **KartaView** · BY-SA 4.0 advertised, unconfirmed | — | — | Unknown | S track, dates hidden; A, B none | #166 |
| **Panoramax** · per instance | — | — | — | 0 | #166 |
| **Cesium ion** · plan-based | OSM boxes, untextured | — | Google tiles, not cleared | Unknown | #164 |
| **Google, Apple, Mappls, Bing** · proprietary | — | — | **Viewing only**, no derivatives | S and B covered (not Bing); A ends only | #164 |
| **IDD, GHMC, Telangana portal** | — | — | Gated or no grant | Not verified | #166 |

## Prototype: licence gate

```sh
python3 tools/imagery_manifest.py docs/review/rights-cleared/manifest.json --today 2027-01-01
python3 -m unittest tools/imagery_manifest_test.py tools/lane_coverage_test.py
```

Output on 2027-01-01, from [Commons metadata](https://commons.wikimedia.org/w/api.php) read that day:

```text
ACCEPT CC0           2023-12-01 Rajasekhar1961   no heading https://commons.wikimedia.org/?curid=142029616
ACCEPT CC0           2023-12-01 Rajasekhar1961   no heading https://commons.wikimedia.org/?curid=142029615
ACCEPT CC BY-SA 3.0  2026-09-19 Tushar0034       no heading https://commons.wikimedia.org/?curid=200153038
ACCEPT CC BY-SA 4.0  2020-01-20 deadrat          stale, no heading https://commons.wikimedia.org/?curid=86344726
S station 0-500 m: {'forward': '0/20', 'reverse': '0/20', 'unaligned': '0/20'}
A way 281764070: {'forward': '0/4', 'reverse': '0/4', 'unaligned': '0/4'}
B way 28110959: {'forward': '0/13', 'reverse': '0/13', 'unaligned': '0/13'}
```

- Rejects NC, ND, proprietary and unknown licences, a missing creator, date or position, and non-https permalinks (exit code 1).
- "Stale" means older than 5 years; "no heading" means it cannot be assigned a direction.
- The gate stores metadata and links only. Importing a file would still need a per-file check and credits in the game, as the README already does for the station photo.

## What would complete #53

1. **Owner decision (#150): a fresh contributor-licensed capture of A and B, both directions.** Pass it through the gate and `tools/lane_coverage.py`; target every 25 m bin covered in both directions, captured within 12 months.
2. Model one B frontage from those frames, using OSM geometry and original textures traced from cleared images only, with credits.
3. **Label-free recognition by someone familiar with Kachiguda (#13).** This is the issue's completion criterion, and it is still open.
