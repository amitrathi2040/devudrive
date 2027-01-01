# Kachiguda public landmark review queue · #53

```sh
python3 tools/commons.py --until 2027-01-01
python3 tools/commons.py --since 2015-01-01 --until 2027-01-01 --json
python3 tools/commons_test.py  # offline
```

Python 3.9+ standard library. No key or paid service. The CLI requests only metadata. Dates are inclusive (defaults: 2015-01-01 through today UTC). JSON includes the bounds, date window, counts and sorted candidates with OSM ID, name, rounded metres, date, license, Commons ID, view status and link. A failed scan exits nonzero; never interpret failure as zero coverage.

## Live sample · 2027-01-01 · map b7f51f4

**995 distinct files → 748 passed date, format and license filters → 26 leads for 10 of 20 selected landmarks.** I checked all 26 thumbnails. **14 show exterior features at 8 targets**; the other 12 do not establish a usable exterior. These counts are for the entire map rectangle, including central Hyderabad west of Kachiguda. They are not neighborhood or road coverage percentages. See [actual output excerpt](review/commons/output.png).

### Exterior previews to compare first

Links go to source pages. Distances are geotag to map anchor, not camera range. Review the original and compare sightlines against independent dated evidence before using any cue.

| Public target | Capture date · license · distance | Visible feature and limitation |
|---|---|---|
| Kacheguda railway | 2020-01-20 · CC BY-SA 4.0 · 59/97 m | [Oblique tower and canopy](https://commons.wikimedia.org/?curid=86344724), [frontal clock tower and wings](https://commons.wikimedia.org/?curid=86344725). Compare proportions; foreground partly obscured. |
| Kacheguda bus terminal | 2020-01-20 · CC BY-SA 4.0 · 41 m | [Red frames and blue central glazing](https://commons.wikimedia.org/?curid=86344726). Separate terminal from railway; no lane inference. |
| Saint George’s Church | 2015-08-02 · CC0 · 133 m | [White pinnacled tower, pointed arches and side bays](https://commons.wikimedia.org/?curid=58098013). Old grounds view, not a gate position. |
| Moazzam Jahi Market | 2018-07-10 · CC0 · 99 m; 2020-05-21 · CC BY-SA 3.0 · 79 m | [Street](https://commons.wikimedia.org/?curid=70753129) and [wider crossing](https://commons.wikimedia.org/?curid=72941507) partly blocked by viaduct; [clearer tower](https://commons.wikimedia.org/?curid=90510276). |
| Gandhi Bhavan Metro | 2020-02-15 · CC BY-SA 4.0 · 123 m | [Named stair and viaduct](https://commons.wikimedia.org/?curid=87412235); which exit remains uncertain. |
| Government ENT Hospital, Koti | 2022-10-23 and 2025-02-06 · CC BY-SA 4.0 · 240/102/92/24 m | [Across road](https://commons.wikimedia.org/?curid=124562241), [gate](https://commons.wikimedia.org/?curid=159984487), [sign](https://commons.wikimedia.org/?curid=159984518), [pediment](https://commons.wikimedia.org/?curid=159984605). Large offsets; do not move the pin. |
| Nizam College | 2020-12-31 · CC BY-SA 4.0 · 201 m | [Arches behind planting](https://commons.wikimedia.org/?curid=98430164). Campus view, street visibility unknown. |
| Osmania Medical College | 2020-05-23 · CC BY-SA 4.0 · 70 m | [Recessed frontage and vertical window bands](https://commons.wikimedia.org/?curid=160347364). Campus building, distinct from the Metro node. |

### What failed exterior review

The two 2023 Kacheguda “entrance” views show a [covered hall](https://commons.wikimedia.org/?curid=142029615). Three Gandhi Bhavan and six Osmania Medical College Metro views show platforms or internal approaches, including [“gates”](https://commons.wikimedia.org/?curid=174962924). [Nampally](https://commons.wikimedia.org/?curid=124562648) is distant and obstructed. The matcher also excludes “in front of” and “view around”: the 2026 Kacheguda example faces other buildings. The [Shyam Mandir references](temple-review.md) lack primary geotags in this scan; no temple street elevation established. Ordinary lanes and label-free recognition remain open.

## Repeating and extending

* Search [Commons GeoData](https://commons.wikimedia.org/w/api.php?action=help&modules=query%2Bgeosearch) file namespace, primary geotags, across `[78.465,17.376,78.509,17.403]` from the pack. Forward API continuation, quarter full 500-result boxes even without a token, clip and deduplicate by page ID. Fail if still saturated at depth 14. The live index can change or omit files.
* Fetch [imageinfo](https://commons.wikimedia.org/w/api.php?action=help&modules=query%2Bimageinfo) in batches of 50. Require JPEG/PNG/WebP, full `DateTimeOriginal` (ISO or English Commons EXIF note, not upload time), and matching Creative Commons label and URL for CC0 1.0, BY or BY-SA 2.0/2.5/3.0/4.0. Metadata can be wrong. Other formats, dates, rights and unindexed files remain unknown.
* Add reviewed public IDs and full normalized filename patterns to `TARGETS`; no nearest-place fallback. Require one match within 250 m using the pack projection and place anchor or building vertex mean. This deliberately misses other scripts, aliases and large sites. Avoid person, residential and sensitive subjects. Numbered hospital files are restricted to reviewed examples. Only map labels and source links are emitted, never raw descriptions, uploader names or camera coordinates.
* New files start `unverified`. Mark `exterior-preview` only after visual inspection, documenting the visible cue here and pinning the Commons page ID and file SHA-1 from `imageinfo` in `EXTERIORS`. Replacement bytes lose the flag. An exterior preview proves neither identity, alignment, present condition, lawful access nor permission to reuse. Before any reuse check [Commons guidance](https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia), original author, source, attribution, license link, changes, share-alike and incidental people/plates. No photos imported. Map anchors © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL.
