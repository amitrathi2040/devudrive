# Street recognition pilot · facilitator only

**All 18 views are game renders. Every real-world match is unverified.** No recognition trial has run. Keep this directory, filenames and [answer key](key.json) out of the participant view.

From the repo root, with Chrome, `playwright-core` and access to the game's script CDNs, run `node tools/street-pilot.cjs` to replace the set. The tool takes only the WebGL canvas at walking height (1.62 m, 63° vertical field of view, pitch −0.04 rad). It suppresses canvas lettering before texture creation, disables photo panels, blocks image requests and checks camera pose, nonblank and distinct frames. Review each pair for text, navigation hints and occlusion after regeneration. Scene details can vary across builds; keep one revision per trial.

### Public sampling key

Game base `bfd0dee`, [© OpenStreetMap contributors, ODbL](https://www.openstreetmap.org/copyright), pack dated 2026-12-31. Bearings are degrees clockwise from north. Each consecutive pair shares a position and turns 180°. These are comparison angles, not travel instructions. The numbered files below are in forward / reverse order.

| Files | Segment | Game cues to check against evidence |
|---|---|---|
| 01/02 | `stationMarket` 0 m | Forecourt opening and station arches |
| 03/04 | 100 m | Bend and side opening |
| 05/06 | 200 m | Long frontage and median end |
| 07/08 | 300 m | Corner setback and side street |
| 09/10 | 400 m | Divider and awning run |
| 11/12 | 500 m | Shopfront spacing and divider continuity |
| 13/14 | [28110958](https://www.openstreetmap.org/way/28110958), 249.2 m | Narrow gap and wall alignment |
| 15/16 | [28110959](https://www.openstreetmap.org/way/28110959), 51.7 m | Open corners and setback changes |
| 17/18 | [281764070](https://www.openstreetmap.org/way/281764070), 10.8 m | Continuous shutters opposite open space |

Station forward follows increasing route distance. Lane forward follows packed way order. Lane distances are straight-line from [Chappal Bazaar node 2935028744](https://www.openstreetmap.org/node/2935028744) to the sampled edge midpoint, using the pack's east/south decimetres. All three are unnamed residential ways without a restriction in the extract; current access is unconfirmed. Way 142301215 is outside 300 m (even its closest north–south offset is over 600 m).

### Evidence gate — project team, before practice

The [2020 station front](https://commons.wikimedia.org/wiki/File:Kacheguda_railway_station_front.jpg) and [facade](https://commons.wikimedia.org/wiki/File:Kacheguda_railway_station_facade.jpg) (deadrat, CC BY-SA 4.0) are context only: the game already references them. The [2026 forecourt image](https://commons.wikimedia.org/wiki/File:In_front_of_Kacheguda_Station,_Sep_2026.jpg) faces other buildings and is also used by the game. See [source review #53](https://github.com/amitrathi2040/devudrive/issues/53). None qualifies as independent held-out evidence. No aligned independent reference established for any lane or corridor position.

1. Privately log each candidate's public source URL, creator, capture date, permitted use, camera location, height, bearing and uncertainty. Require independent, rights-cleared views never used for modelling or practice. Use permitted private viewing only; do not redistribute imagery or use personal locations. Reject identifying details, readable place clues, watermarks that cue an answer or required notices that cannot be preserved appropriately.
2. Compare against the key: aim within 10 m along the same street, same side of the junction, within 15° and roughly walking height (1.4–1.9 m). Check the visible opening order and sightline; reject ambiguous poses. Log observed agreement, mismatch or unknown for the table cues. Don't discard a valid match just because the model is wrong. Flag changed or obstructed scenes separately.
3. For each eligible target prepare three held-out real views: target and two nearby **different segments** with similar width, frontage type, lighting, framing and direction of approach. Start with the other two lanes for a lane target, or neighbouring corridor stops for a corridor target. Replace obvious outliers with comparable public alternatives. Never use a station landmark as a lane distractor. If the target or two fair alternatives are missing, mark **unsupported**, skip and report the gap.

### Private session and tally

1. Shuffle eligible segments with paper slips. Alternate which direction is practised first across segments; invert that assignment next run. Show only one game direction per segment full-screen, without viewer chrome. Withhold its opposite. After practice mix same-direction and reverse probes; use just one probe per segment per run to avoid answer leakage. Balance the two conditions across runs. Keep a private key of the practice direction, probe direction and independently shuffled A/B/C positions. Avoid reusing real views within a run.
2. Show the three real choices without the game frame or feedback. Ask “Which looks like the street you saw, or are you unsure? What helped?” Accept pointing. Then ask “Same way or facing back, or unsure?” No place names or reading required. Reveal no answers during the run.
3. Use paper tally marks only. Group by **corridor vs lane, segment, probe bearing/direction and same vs reverse**. For every presented trial increment attempted, including unsure. Increment segment correct for the keyed choice; independently increment direction correct for the right same/back answer. Count unsure separately for each question; optionally count both correct. Tally wrong segment choices by alternative and cues by category (opening, setback, wall, divider, landmark order, other). No names, ages, quotes, recordings, device IDs or individual histories. Destroy slips after aggregation.

```text
group | segment | probe | condition | attempted | segment correct | segment unsure | direction correct | direction unsure | both | confusions | cues | evidence gaps
```

Report each correct count over attempted and both unsure counts. Zero attempts means untested, never a score. Keep unsupported and missed views visible. Share only anonymous aggregates where appropriate under [#13](https://github.com/amitrathi2040/devudrive/issues/13), separately from route recall. This pilot cannot establish ward-wide recognition or readiness for independent travel.
