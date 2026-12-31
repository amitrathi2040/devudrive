# Business coverage: Kachiguda and Abids

[Issue #41](https://github.com/amitrathi2040/devudrive/issues/41) · 2026-12-31 · coordinates below are **latitude, longitude**, transcribed from published map records. Decimal precision does not establish accuracy. Keep the existing OSM point distinct; no new storefront placement is verified.

## Public pins and conflicts

| Search | Evidence | Placement decision |
| --- | --- | --- |
| Master Bakers, Kachiguda | [Yappe](https://yappe.in/telangana/hyderabad/master-bakers/240210) `17.3917992, 78.4895052` and [magicpin](https://magicpin.in/Hyderabad/Hyderabad-City/Restaurant/Master-Bakers/store/3727c1/) `17.391857, 78.4893498` both identify Varakantham Chambers, Narayanguda Road. | Strong address lead. Pins differ by about 18 m. [WhatsHot](https://www.whatshot.in/hyderabad/master-bakers-v-6744) lists 3-4-419 but its page data puts the point at `17.390511, 78.498103`, about 0.9 km east. Check the shop unit before placing a label. |
| Ratnadeep Supermarket, Kachiguda | [Yappe](https://yappe.in/telangana/hyderabad/ratnadeep-supermarket/647981) `17.3898323, 78.4942309` identifies 3-2-841, Station Road, beside Bhadruka College. The pin is about 114 m from the extract's Badruka college node 5733415826. | Plausible lead. [magicpin's Heritage Sale Point](https://magicpin.in/Hyderabad/Chappel-Bazar/Grocery/Heritage-Sale-Point-(Ratnadeep-Super-Market-Kachiguda)/store/1608a07/) references Ratnadeep and the same number but points about 477 m south at `17.3855404, 78.4942258`. A sales counter is not independent confirmation of the supermarket pin. |
| Ratnadeep Super Market, Abids | [magicpin](https://magicpin.in/Hyderabad/Abids/Grocery/Ratnadeep-Super-Market/store/3936c5/) publishes `17.393, 78.473` under ABIDS but gives D.No 2-2-3/6, opposite ATI Vidyanagar. | Conflicting locality and coarse coordinates. Require a branch-specific address and matching map record. |
| Existing Ratnadeep supermarket | [OSM node 7244264230, v2](https://api.openstreetmap.org/api/0.6/node/7244264230.json) `17.3995968, 78.4862354`, `shop=supermarket`. Already in the extract. | No address tag. Closer to the Narayanguda suburb node than either target anchor. Do not duplicate or assign to either branch. |

[Ratnadeep](https://www.ratnadeep.com/) confirms the brand spelling. Its [store locator](https://www.ratnadeep.com/store-locator/) displayed “Limit exceeded” in the embedded map. No evidence establishes **Ranadeep** as an alias in either area. For directory pins, inspect `geo` in page JSON-LD or the directions link; WhatsHot uses `location` in page data. These are research citations; reuse rights for directory data are unconfirmed. Seek an openly licensed POI or permission before importing. No opening status, entrance, signage or appearance was observed.

## Offline check

From the repository root run `python3 tools/business_coverage.py` (standard library). Result for `public/kachiguda.json` at `7fb70dc`:

```text
Area                 Places   Flagged    Hits
Full extract            546      332       1
Kacheguda / 500 m        28       19       0
Abids / 500 m            48       29       0
Building names: 0 hits / 20803 records
Ratnadeep supermarket / node 7244264230
  1597 m from Kacheguda suburb node
  1480 m from Abids suburb node
  291 m from Narayanguda suburb node
```

The two samples use straight-line distances from OSM suburb nodes 2460493707 and 2261561636, not station catchments or administrative boundaries. The full scan includes points outside both circles. “Flagged” counts named places with the bake's business flag (including institutions). Hits search all primary names for Master Bak… and both supermarket spellings, ignoring case and separators. Building names are checked separately; occupants repeat place nodes. Missing names, alternate scripts and features omitted by the bake can cause misses. Zero hits cannot establish absence.

For a wider check, rerun this [Overpass](https://overpass-api.de/api/interpreter) query. On the review date it returned only 7244264230 and [6308262637](https://www.openstreetmap.org/node/6308262637) (`17.4098159, 78.4926179`, north of the extract). Data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL.

```overpass
[out:json][timeout:30];
nwr[~"^(name|brand|name:en)$"~"master.*bak|rat?na *deep",i](17.37,78.46,17.41,78.52);
out center;
```
