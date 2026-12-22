# Wildwood Elementary · driveway crossing evidence

**Use [signs.json](signs.json) for the two approach posts.** Map coordinates are metres east and south. Faces point toward approaching traffic. Keep these posts distinct from the two crossings in the parking loop and the crossing of the driveway at Strong Street.

| Pole | Approximate 2011 design registered to 2025 paint | Game post | Outward unit normal | Axis to physical walk / asphalt |
|---|---|---|---|---|
| West, inbound | 36.36, 305.49 | 36.29, 305.43 | +0.1054, −0.9944 | 0.64 / 0.63 m |
| East, outbound | 46.32, 309.75 | 46.05, 309.92 | −0.0548, +0.9985 | 0.88 / 0.99 m |

The Westgate banks use the [crossing fit](crossing/README.md). The west and east posts are 0.09 m and 0.32 m from the design estimates. The survey packet retains the earlier Wildwood starting points. Schoolyard had moved the west post to (36.87, 305.36) and left the east one at (50.94, 310.51) pending the driveway correction. Town INFRA 11583 at (50.068, 311.092) predates that redesign.

The W label in the packed mask includes a buffer that keeps vegetation back from the path. Both axes are inside this buffer. The distances above use the physical ribbon triangles and fitted pavement edge. The [contact check](crossing/check-contact.py) also tests the post bases against the ramp surfaces. Sign elevations are relative to modeled ground.

## Sources and limits

- [MassDOT project 606229, June 1, 2011, sheet 12](https://www.amherstma.gov/DocumentCenter/View/4985#page=12) shows a single assembly facing each approach, S1-1 above W16-7pL. Each lower arrow points down left toward the crosswalk. [Sheet 14](https://www.amherstma.gov/DocumentCenter/View/4985#page=14) assigns fluorescent yellow-green school panels, black symbols and borders. The nominal 30-inch panel is 0.762 m square. The plaque measures 0.6096 × 0.3048 m. The 36-inch note applies specifically to East Pleasant Street. Note 4 gives a 2.1336 m minimum from applicable curb, sidewalk, or near travel edge to the sign bottom. The game references nearby raised surface samples. Plate gap, support details and nearest grade sample are model interpretations. No current legal compliance is claimed.
- [Toni Cunningham's Wildwood departure photo](https://www.amherstindy.org/wp-content/uploads/2021/06/IMG_5120-1024x768.jpg), published [June 3, 2022](https://www.amherstindy.org/2022/06/03/opinion-choosing-the-site-for-our-new-elementary-school/), shows a cropped yellow-green panel, black diagonal down-left arrow and perforated gray post at the right edge. It cannot establish a second face, exact position or current installation. The file path is dated June 2021. The shutter time is unknown.
- [MassGIS spring 2025 imagery](https://www.mass.gov/info-details/massgis-data-2025-aerial-imagery) shows the rail pair around (41.35, 307.61) tilted about 0.073 m south per metre east. This is a local estimate from rail profiles. The 2011 post offsets use points on sheet 12 rendered at 4,820 pixels wide. A 671-pixel interval from station 33 to 34 equals 30.48 m. The sheet crop, reference points and directions are in signs.json. The seven main bright stripes appear concentrated between about x37.3 and 44.7. The approaches differ from the historical plan. Allow at least 0.5–1 m uncertainty in post estimates and potentially much more for changed curbs. The [USGS 2015 laser returns](https://usgs-lidar-public.s3.amazonaws.com/USGS_LPC_MA_ME_MA_QL1_UTM18_L1_2015_LAS_2018/ept.json) contain no conclusive head or pole cluster at the two proposed landing edges. The field measurements use permitted sources only.
- [Town 2009 landbase](https://www.arcgis.com/home/item.html?id=8ac63f8b93674729b2c7c0a3bb53ac39) © Town of Amherst, University of Massachusetts Amherst and Infotech Enterprises Ltd., [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Coordinates transformed to game metres. The [parking packet](../../src/wildwood-parking.json) records four internal sign points, INFRA 11662–11665. The positions follow the ends of parking bays around hatched aisles. Their legends and faces are unconfirmed. The possible face vector in signs.json assumes each faces the adjacent stalls. A [winter photo](https://www.amherstindy.org/wp-content/uploads/2021/02/Wildwood-Toni-1024x768.jpg) published [February 5, 2021](https://www.amherstindy.org/2021/02/05/parents-voice-concerns-over-prolonged-remote-learning-as-effort-is-launched-for-partial-school-reopening-in-march/) shows a small blue panel at far right. It does not identify a particular sign point. [OSM 6304679661](https://www.openstreetmap.org/node/6304679661) and [6304679664](https://www.openstreetmap.org/node/6304679664) describe uncontrolled crossings. Neither establishes a school sign. © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0.
- Treat photography and plan art as view-only. Only original symbols and geometry belong in the game. No photo or plan image is included here.

## Independent checks

The original packed faces have a 0.928 m high pentagon and a 0.309 m high plaque. The lower edge sits 1.9785 m above the base. The west post at (32.12, 305.57) lies across the walk from the travelled way. The old [lawn capture](../../output/schoolpath-release/lawn.png) corroborates the position. The new positions and grade samples use the proposed [source data](../../scripts/field/posts.json). The checker tests the sign geometry separately from the bake. It deliberately rejects the original west position.

Run the following read-only commands from the project root. The final command expects the updated geometry to be packed into the player data under Unity/Assets.

```sh
node scripts/field/survey.mjs --probe
node scripts/field/packed.mjs --brief
node scripts/field/packet.mjs | cmp scripts/field/signs.json -
node scripts/field/verify.mjs
```
