# East deck 6009

The [2009 Amherst landbase](https://www.arcgis.com/home/item.html?id=8ac63f8b93674729b2c7c0a3bb53ac39) locates DECK 6009 against BLDG 4571. Its measured area is 15.978 m². The [registration](deck-survey.json) retains all four surveyed corners in world metres and the house frame. The platform’s contact rectangle is within 0.2 mm of those projected corners, a numerical alignment tolerance rather than real-world survey precision. The former landing overlapped the corrected shell by 6.7384 m². The corrected rectangle clears that wall and its footprint intersection-over-union rose from 0.468506 to 0.999942.

The [USGS 2015 laser scan](https://usgs-lidar-public.s3.amazonaws.com/USGS_LPC_MA_ME_MA_QL1_UTM18_L1_2015_LAS_2018/ept.json) gives 70 unclassified last returns 0.2 m or farther inside the deck outline. Of these, 66 are within 0.1 m of the median. After subtraction of the house datum 79.43 m, the 5th, 50th and 95th percentiles are +0.50, +0.55 and +0.62 m respectively. The landing therefore sits at game height −15.020 m.

| Contact | Earlier | Corrected |
| --- | --- | --- |
| Deck centre, east and south | 710.528, −1011.493 | 710.817, −1010.298 |
| Width × depth | 4.918 × 3.677 m | 4.716 × 3.388 m |
| Deck above house datum | 0.216 m | 0.550 m |
| Descent to terrain | Two treads | Four 0.312 m treads with five 0.16273 m rises |
| Floor and obstacle records | 3 and 6 | 5 and 8 |

There is no adjoining STAIR polygon in this survey. The central axis, tread count, double door, lamps, balusters and two planted pots are design choices. The original board and furnishing generators still produce them. The additional rise triggers the existing sloped handrails. Two rectangular timber stringers now clear the walking caps by at least 42 mm. The lower ends sit inside the first riser. The posts and bottom riser extend 1.35 m beneath nominal grade to meet the coarser distant surface. This buried length is a rendering accommodation.

## Reproduction

Use the existing Node and alignment Python environments from project root. The first two commands are read-only checks against the packed resources. The third command checks the proposed deck generator against the frozen release before a local bake.

~~~sh
d=scripts/field/east
.cache/alignment/tools/bin/python -IB "$d/deck-survey.py" | cmp - "$d/deck-survey.json"
node "$d/check-deck.mjs"
node "$d/check-deck.mjs" --candidate scripts/orchard-decks.mjs
~~~

The replay checks SHA-256 digests for the original Ridgewalk snapshot in `.source-versions/ridgewalk-release-01`. It matches all eight original position and material blocks to Cherry.bytes, checks every original deck contact against LoopPlants.json, verifies the [new contact records](pins.json), and compares the seven unaffected decks byte-for-byte, including all stair geometry, plantings in pots, and their yard stamp arguments. The standard packed check also verifies the new eight blocks and contacts in the current resources. The standalone candidate mode does not assert an updated player or packed build. Native stair traversal and camera views require separate in-player verification.

Source credits for the transformed town geometry are © Town of Amherst, University of Massachusetts Amherst and Infotech Enterprises Ltd., [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The USGS data are public domain. No photos or image textures are embedded here.
