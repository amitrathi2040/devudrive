# Ward 80: can the station reach the mapped roads and get back?

Run `python3 tools/ward-network.py` (about 25 s) with Python 3.10+ and Shapely 2.1+. Add `--image` with Pillow and Arial.ttf installed to regenerate [the diagram](review/ward-network/audit.jpg). The audit reads the existing `public/kachiguda.json` and saved polyline6 rides in `public/index.html` offline. See [extract format, bounds and rebuild](abids.md). Source: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0, 2026-12-31T08:36:07Z, [Ward 80](https://www.openstreetmap.org/relation/7866628).

## Offline bake regressions

Run `python3 tools/kachiguda_test.py` with the same dependencies. The tests substitute a synthetic ward and bent service way for the two download steps, run `kachiguda.extract` into a temporary directory and pass the serialized road to the audit graph. For source order A–B–C, `oneway=-1` must bake as C→B→A. The retained `-1` tag is provenance: reversing again would route the wrong way. Controls cover `oneway=yes` and public two-way travel.

Each of `access=private`, `access=no`, `motor_vehicle=private` and `motor_vehicle=no` must keep the road in the pack but exclude both segments from the graph. Check the restriction bit (index 6): the pack does not retain `motor_vehicle` in the attribute dictionary. These fixtures test import and graph behavior, not permissions on the ground.

## Station and bus stand

All five traces matched continuous directed segments after removing restricted records and cutting at gates. The independent decoder projects the rides to packed decimetres (east, south). Each leg must fit a single segment within 20 cm at both ends, advance in an allowed direction and meet the next segment at a shared vertex. A missing match, unexpected bus turn, displaced station anchor or conflicting packed access/direction flag fails the command. Counts and spatial overlaps are review output.

| Saved trace | Matched ways in travel order | Nearest ward gate / footprint (m) |
| --- | --- | --- |
| `stationMarket`, first 500 m | 1207651886 → 1207651887 → 238196322 → 313328465 → 312540651 → 313327642 → 313328715 | 6.85 / 3.36 |
| `clinic`, first 100 m | 355702790 → 160458041 → 238196322 | 68.42 / 7.95 |
| `return`, last 100 m | 314807831 → 160458041 → 355702790 | 67.15 / 7.95 |
| `college` and `bus`, 240.6 m each | 355702790 both directions | 99.06 / 3.00 |

The saved right turn out and left turn back meet at `[30573,-10883]`. [355702790](https://www.openstreetmap.org/way/355702790) and [160458041](https://www.openstreetmap.org/way/160458041) are two-way in the pack. The adjacent [1374007374](https://www.openstreetmap.org/way/1374007374) runs **away** from that junction toward `[30674,-10715]`. The [TGSRTC inner road](https://www.openstreetmap.org/way/421213772) connects at both white dots in the diagram; neither saved turn requires it. All four ways lack a retained `access` value and have restriction flag 0. **Bus depot access and legal turns remain unknown.** The pack has no restriction relations, exceptions, conditional rules or complete vehicle-specific tags. Check via-node/way restrictions and signs independently before treating the loop as public or prohibiting the turn.

## Full station to Jagdish Market journey (#15)

Jagdish Market lies outside Ward 80, so the last check uses every unrestricted extract record with every gate-incident segment cut. The full 3,520.7 m `stationMarket` trace matches 25 continuous directed ways: 19 one-way, nine unnamed (312541040, 281764088, 312387019, 656620157, 1544011497, 1129143536, 1096227876, 1129143538, 310462103). Named ways in order: Kachiguda Station Road, Sultan Bazar road, Tilak Road, Abids Road, Abids to MJ Market Road, Nampally Station Road, Chirag Ali Lane and Jagdish Market road. The nearest gate is 3.04 m off the line at about 1,920 m and is not on a matched segment.

The same line cannot be driven in reverse: leg 1 leaving Jagdish Market already runs against one-way Chirag Ali Lane ([28110147](https://www.openstreetmap.org/way/28110147)). A separate directed return to the station anchor exists, shortest 3,066.1 m, so the game's reverse headings remain comparison views only. A return route would need its own trace and decisions.

The command lists footprints within 2 m of the centreline. Six sit inside the estimated half width: 357034860 (0.56 m), 358129950 (0.63 m) and 358129971 (0.83 m) on unnamed 281764088 near 1,406–1,452 m (half width 3.40 m); 357306280 (0.66 m) and 357306274 (1.15 m) on Tilak Road 1096227875 near 2,543–2,566 m (4.00 m); 417247459 (1.61 m) on Chirag Ali Lane near 3,366 m (2.65 m). Widths are class estimates and the footprints are OSM outlines, so these are review leads for geometry owners, not confirmed obstructions. `street-check.cjs --full` has no view at these distances.

## Boundary and barrier checks

Select whole records intersecting the ward polygon, including their tails. Of 421, 71 have the restricted bit and 74 are one-way (categories overlap). The graph uses exact shared packed vertices, not asphalt overlap. It follows stored order including any already reversed `oneway=-1` ways; none occur here, so this run cannot validate reversal at import. The station anchor `[30710,-10410]` is 0.57 m from the saved start. Forward and reverse searches test whether a segment can be traversed on a trip from and back to that anchor, possibly via different roads.

| Graph | Round trip | Out only | Return only | Neither |
| --- | ---: | ---: | ---: | ---: |
| Ward records, ignore gates | 1,294 | 32 | 16 | 24 |
| Ward records, omit gate-incident segments | 1,267 | 32 | 16 | 24 |
| Same 1,339 segments, allow connections through the surrounding extract | 1,339 | 0 | 0 | 0 |

The 72 apparent gaps are selection effects. The last row uses the wider graph only for transit; totals always describe ward records. The gate scenario removes entire adjacent segments, including approach lengths. Of 64 ward gate points, 23 coincide with vertices on unflagged records. Four are interior: 281764071, 355709792, 1243377790 and 1390624033. For example, [1243377790](https://www.openstreetmap.org/way/1243377790) has a gate at `[21466,-10550]` about 4.6 m from its junction with 28110954. Verify physical access before changing these cuts. Gate points lack opening state and permission details.

Two unjoined line crossings are layer 1 over layer 0 (28110968 and 310473530 over 28111570). The sole unflagged centreline overlap above 1 m with a ward footprint is [1330621570](https://www.openstreetmap.org/way/1330621570) under [357046528](https://www.openstreetmap.org/way/357046528), 11.1 m. The way is a layer −1 tunnel: treating every footprint as a flat barrier would flag a likely false obstruction. No runtime blockage established.

## Elevation and measurement limits

Road vertices store east and south only, including the first 500 m from the station. The bake retains `layer`, `bridge` and `tunnel` tags where present, but imports neither `ele` nor terrain heights. Layer numbers describe relative order at crossings, not metres. The audit treats a missing layer as `0` for comparison; that is not a measured ground level. Any vertical offset is inferred. Grades, deck heights and tunnel clearances need independent measurements.

This is an independent graph check against the same snapshot. Packed coordinates can conflate distinct nodes. The crossing check covers proper line crossings, not near misses or all endpoint contacts. Widths are class estimates on 414 records, lane-derived on five and width-tagged on two. Distances are planar centreline minima, not vehicle clearance. No collision simulation, independent street imagery or field verification is included.
