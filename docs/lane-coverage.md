# Street-level photo coverage per lane · #166 · 2027-01-01

[#166](https://github.com/amitrathi2040/devudrive/issues/166) · builds on [OpenCode's Panoramax and Commons matrix](https://github.com/amitrathi2040/devudrive/issues/166#issuecomment-8275629731), the [frontage study](review/frontage-study/README.md) and commercial providers in [provider-coverage](provider-coverage.md) (#164). Those findings are linked, not repeated.

## Result

- **Mapillary is the only open source with a real street sequence on any sample.** It covers the station 0–500 m corridor in both directions, but only in **two forward-facing phone/dashcam passes from December 2017**, both by one contributor. There are no 360° images, and nothing newer than nine years old.
- **Ways A (281764070) and B (28110959) have no Mapillary lane frontage.** Two frames at A's north end look along Station Road across the junction, not down the lane. B has none within 15 m; the nearest Mapillary image is 68 m away.
- **KartaView's public map draws a track along Station Road** and a north–south side road, but none on A or B. The public map shows no photo points or dates without sign-in, so the track's dates, direction and licence are **unknown** (access limit, not absence).
- **For repeatable lane coverage, the open sources do not yet suffice.** A fresh, dated, two-direction capture of A and B is still needed; see [Securing coverage](#securing-coverage).

![Mapillary coverage per 25 m bin and direction for the three samples](review/lane-coverage/mapillary-bins.png)

*Original diagram from metadata only (no images). Green = forward (westward from the station; along OSM node order for A and B), blue = reverse, amber = image within 15 m whose heading is more than 45° off the lane.*

## Coverage matrix

Samples match #164 and #165: S = saved `stationMarket` line 0–500 m, A = [way 281764070](https://www.openstreetmap.org/way/281764070) (98 m), B = [way 28110959](https://www.openstreetmap.org/way/28110959) (307 m). Bins are 25 m along each line; an image counts within 15 m of the centreline.

| Source · evidence | S · station 0–500 m | A · 281764070 | B · 28110959 | Rights for a browser game |
|---|---|---|---|---|
| **Mapillary** (observed in public viewer + coverage metadata) | **Westbound 12/20 bins, 23 images, 29 Dec 2017. Eastbound 11/20 bins, 24 images, 31 Dec 2017.** Every bin has at least one frame counting unaligned ones. 0 panoramas. One contributor, 3 sequences | **0/4** along the lane; 2 cross-junction frames from Station Road, 31 Dec 2017 | **0/13** | Images default to CC BY-SA 4.0 with exceptions; API needs a registered app; no mere redistribution (OpenCode's [terms reading](https://github.com/amitrathi2040/devudrive/issues/166#issuecomment-8275629731)). Each frame's licence must be confirmed individually |
| **KartaView** (public map observed) | Track line along Station Road; **dates unknown** (no points or dates without sign-in) | No track | No track | Prior BY-SA 4.0 reading not reconfirmed; API returned *Restricted access* to OpenCode |
| **Panoramax** | 0 (OpenCode) | 0 | 0 | Per-instance licences |
| **Wikimedia Commons** | 11 geotags, no sequence (OpenCode) | 0 | 0 | Per-file CC licences |
| **IDD, GHMC, Telangana portal** | Not sample-verified; gated or 404 (OpenCode) | — | — | No redistribution grant found |
| Commercial viewers (Google, Apple, Mappls) | Covered; see #164 | Google ends only | Covered | Viewing only; no derivatives (#164) |

### What the Mapillary frames are, and are not

- Both passes are single forward-facing cameras, so each direction shows one side's frontage at an angle, not a straight-on elevation.
- December 2017 predates most of today's signs and shops. This is useful for road layout and junction shape, not for current facades.
- No frame, pixel, panorama ID list or tile has been copied into this repository. The counts above are derived facts about coverage.

## Method and limits

- **Date:** 2027-01-01, 10:45–11:05 UTC. Google Chrome on macOS, driven by Playwright at 1280×860. No sign-in, account, upload or purchase.
- **Mapillary:** opened the public [web app](https://www.mapillary.com/app/?lat=17.38962&lng=78.49664&z=17) at the station and at the A/B junction, clicked points to read contributor and date, and checked the capture filter (no date, user or 360° filter applied). The viewer loads the public z14 coverage tiles; `tools/lane_coverage.py` decodes those tiles' *image* layer (position, capture time, heading, 360 flag, sequence) and bins them per lane. The four tiles are not committed. With a registered Mapillary client token, the same tiles can be fetched directly:

  ```sh
  MAPILLARY_TOKEN=... python3 tools/lane_coverage.py --image docs/review/lane-coverage/mapillary-bins.png
  python3 tools/lane_coverage.py --tiles DIR   # or decode saved z-x-y.mvt tiles
  python3 -m unittest tools/lane_coverage_test.py
  ```

  Needs shapely, mapbox-vector-tile and Pillow. The z14 layer carries individual image points; images withheld by Mapillary's privacy review would not appear.
- **KartaView:** opened the public [map](https://kartaview.org/map/@17.3896,78.4945,17z) at z14, z17 and z19. It rendered raster track lines only; clicking the line opened nothing.
- **Not tested:** real phones; sequences uploaded after 2027-01-01; Mapillary images hidden by privacy review; KartaView dates.

## Securing coverage

Nothing is requested or captured until the owner decides (#150).

1. **Use Mapillary 2017 only for road-layout checks on S**, not for facades or recognition trials; it is too old for #13.
2. **A fresh capture is the smallest reliable fix for A and B.** The cheapest repeatable method is a contributor-licensed phone sequence uploaded to Mapillary or Panoramax under CC BY-SA 4.0: both directions, at walking pace, about every 5 m, with headings. That adds ~800 m of frames (A and B, both ways) and makes the coverage re-checkable by this tool. It needs a person on the street, so it is an owner decision, not something an agent can do.
3. **Re-run `tools/lane_coverage.py`** after any upload; pass if every bin on A and B is covered in both directions within the last 12 months.
4. For #172, lane alignment should not count on open imagery for A; B has commercial coverage only (#164).
