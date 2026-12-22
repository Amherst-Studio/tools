# Harvard Avenue at North Whitney Street

Staged only. The nearest ranked mirror location lies 376 m from the high school survey origin, 417 m from the middle school origin, and 911 m from Wildwood in a straight line. This review covers one junction only. It changes no live files.

## Decision

On Harvard road 553 (OSM way 9057597), retain the existing inbound sign and bar at each node. Suppress the corresponding mirrored departures. Leave North Whitney road 716 (way 9057943) as the through street. These are high-confidence inferences from the tagged stops and independent geometry. Sign faces and current legal controls have not been inspected in person.

| Source stop | Existing approach to retain | Mirrored departure to exclude | Physical paint omitted |
| --- | --- | --- | --- |
| 6300399603 at (590.9, 1049.2) | Eastbound from west, index 288 | Westbound, index 289 | 10 white triangles |
| 6300399604 at (607.7, 1051.3) | Westbound from east, index 291 | Eastbound, index 290 | 6 white triangles |

The indices refer only to the captured Strong packet. The gate uses the two source IDs, source ways, two opposite leg neighbours and travel direction. Never filter by index or street name alone.

### Evidence

- [OpenStreetMap contributors under ODbL](https://www.openstreetmap.org/copyright), local survey dated 2026-12-12. The way is two-way. Both nodes have highway=stop and stop=minor but no direction. They lie on the approaches, outside the actual junction at (599,1050.2). The generic rule currently interprets both legs of each node as needing a control.
- [Town of Amherst 2009 landbase](https://www.arcgis.com/home/item.html?id=8ac63f8b93674729b2c7c0a3bb53ac39). The two TRAFFIC_SIGN points found in a 138 × 104 US-foot search centered on the junction are 10276 on the southwest corner and 10336 on the northeast. Both are on the entering right shoulders. A point gives a support location, not a face or legend.
- [MassGIS, Commonwealth of Massachusetts, spring 2025 aerial imagery](https://www.mass.gov/info-details/massgis-data-2025-aerial-imagery). The top row of the local reference sheet in `.cache/strong-town/sites0.jpg` shows this junction. Short transverse bright runs centered near (587.37,1048.46) and (611.01,1049.34) sit beside those supports. Their sampled mean luma is 39.1 and 45.9 code values above neighbouring pavement. These runs cover only the brightest 10 and 12 pixels, not necessarily the full stripe. Pixel scale is about 0.22 m. The estimated stripe centers differ from the original native bar centers by roughly 4.0 and 3.2 m. Neither the gate nor this audit claims to correct these positions.
- TOA09_PAVE_MARK 17547 and 17548 identify a western crossing. The aerial shows partial worn transverse paint there. It is missing from native road paint. Mark as pending for a separate approach, grade, landing and setback pass. Moving the native plates, assuming exact rung dimensions or inventing matching eastern facilities is out of scope.

## Production hook for a future isolated pass

Copy harvard.json and rule.mjs together. Import harvardApproaches into scripts/roads.mjs. Construct the gate after the existing graph, profile and road survey are available, just before function control. Invoke it immediately at the top of control, before painting or registering any stop.

```js
const keepHarvard = harvardApproaches(roads, survey, profile)
// first line of control(n,l,kind,id,tag,...)
if (!keepHarvard(n,l,kind,id,tag)) return
```

The driver rule, visible white bar and stop furniture all originate there. The exclusion cannot leave a pole through RoadFurniture.cs or a phantom driver stop through Streets.cs. In Homecoming.Drive the cruise branch calls Streets.Driver.Limit. Traffic.cs uses that same projection. Manual steering and braking, graph topology, speed limits, road widths, pathfinding and the walk graph do not depend on this filter. The linear classifier in replay.mjs samples the registered lanes with the actual angular and distance cutoffs. It checks which controls are eligible before and after the junction. It makes no claim to simulate Unity movement, stop dwell, physical collision or frame timing.

## Portable verification

Run from the project root. Only harvard.json, rule.mjs and replay.mjs are required for replay. Use before.json as the recorded Strong baseline. An unchanged town is expected to fail --after. A new baseline can be captured with --before redirected to an unused file before making the dedicated change. Do not mix other corrections into this comparison. Restore the existing sign survey when assembling the candidate packet.

```sh
D=scripts/field/strong/town/harvard
node "$D/replay.mjs" --before
node "$D/replay.mjs" --after "$D/before.json"
```

Verified before and projected result. The existing packet selects both 6300399603 and 6300399604 in both Harvard travel directions. Filtering these two departures leaves only the entering stop each way. The Whitney through lanes select none in both runs. The predicted packet has 403 total controls, 183 stops, unchanged signal and yield counts, and 4,965,131 triangles. Cell (4,7) shrinks from 20,124 to 19,916 bytes. The checker pins the full predicted paint SHA, cell SHA, all rules, all signs, every retained control and updated directory offsets. No future actual packet or native run is claimed here.

For optional independent evidence checks, the source verification helpers consume local cached imagery and the original GDB without downloading or copying anything into the game.

```sh
node "$D/aerial.mjs"
PYTHONDONTWRITEBYTECODE=1 .cache/alignment/tools/bin/python "$D/evidence.py"
```

A final native check should drive both Harvard directions under cruise and inspect the exit for a second stop or residual sign. Check both Whitney directions for uninterrupted travel and inspect street-level and overhead views for other paint changes. Keep this step separate from the earlier Strong release, whose historical finish guard pins array index 396. Removing the two earlier rows shifts that index to 394 while preserving source -16 on road 809.
