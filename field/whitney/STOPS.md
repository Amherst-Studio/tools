# Harvard Avenue stop approaches

Two inbound stop controls on Harvard Avenue meet North Whitney Street. Neither an outbound mirror nor a through-street stop is justified at this junction. The two source nodes are unchanged. This record supersedes the directional-only proposal in the previous Strong audit for this location.

## Observations and fit

| Source | West approach | East approach |
| --- | --- | --- |
| [OpenStreetMap way 9057597](https://www.openstreetmap.org/way/9057597), local survey dated 2026-12-12 | node 6300399603, entering east | node 6300399604, entering west |
| [Town 2009 landbase](https://www.arcgis.com/home/item.html?id=8ac63f8b93674729b2c7c0a3bb53ac39), generic traffic-sign point | 10276 at (586.628, 1052.011) | 10336 at (611.344, 1047.858) |
| [USGS 2015 QL1](https://usgs-lidar-public.s3.amazonaws.com/USGS_LPC_MA_ME_MA_QL1_UTM18_L1_2015_LAS_2018/ept.json), nearby non-ground returns | One elevated point 2.10 m above local ground, 0.18 m from the town point | Three points 1.71–2.25 m above local ground, centroid (611.156, 1047.464) |
| [MassGIS, Commonwealth of Massachusetts, 2025 imagery](https://www.mass.gov/info-details/massgis-data-2025-aerial-imagery), bright paint center and fitted dx/dz | (587.378, 1048.461), −0.225 | (611.025, 1049.342), −0.106 |
| Game paint center, length | (587.378, 1050.111), 2.46 m | (611.025, 1050.368), 2.625 m |
| Game support, outside lane pavement | Town point, 0.272 m | 2015 return centroid, 1.190 m |

Coordinates are local game metres east and south. The recorded decimal precision is for repeatability. Survey dates, foliage, shadows, wear and orthophoto resolution limit alignment. Neither the historical points nor laser returns prove the displayed sign faces. The inbound-only decision combines two distinct minor stop nodes, their placement on opposite sides of a through road and the locations of the two supports and visible stripes. [OSM attribution and database terms](https://www.openstreetmap.org/copyright) apply. No aerial pixels are packaged in the game.

The 2025 imagery has about 0.22 m per source pixel. The independent bright rows give median apparent widths at half maximum of 0.422 m west and 0.416 m east. The model uses one 18-inch (0.4572 m) white line on each approach. The exact as-built widths and end caps are uncertain. The modeled width fits the [FHWA MUTCD guidance, page 573](https://mutcd.fhwa.dot.gov/pdfs/11th_Edition/mutcd11thedition.pdf#page=613). The [2026 Massachusetts amendments](https://www.mass.gov/doc/massachusetts-amendments-to-the-11th-edition-of-the-manual-on-uniform-traffic-control-devices-2026/download#page=63) also discuss high-speed lines. Harvard has a 25 mph game profile. This reconstruction makes no certification of legal compliance.

The 2009 pavement fit and laser checks in REGISTER.md support keeping the 553 and 716 centerlines. We retain each bright run's east coordinate and measured skew. The center is fitted to the actual playable lane, 1.650 m south of the raw western bright-run centroid and 1.026 m south of the eastern one. This deliberately accounts for the difference between native and source coordinates at each arm. It is not a common offset applied to other blocks. The western end of the crossing lies at least 4.5 m east of the western stripe's easternmost edge.

## Geometry and behavior

WorldData.RightLane uses 44% of the half width for Harvard, giving 1.34112 m for both arms. Each traffic rule is anchored on the road axis with a plane passing through the stripe at that offset. Both support positions are encoded relative to those anchors. The normal native stop-sign assembly follows RoadFurniture and signs get their ground level from Data.World. The width and tangents drive the usual approach check for cruise and traffic. Manual handling, routing topology, speed limits and the North Whitney through approaches are unchanged by these two rules.

The integration uses whitneyStop in the stops loop and isWhitneyStop to exclude these exact poles from generic relocation. Both prior mirrored departures and the two original inferred bars are replaced. All four original rectangles should disappear. Two replacement rectangles use the normal 3 m terrain-triangle splits. The manual aerial-to-lane fit requires review if the registration, widths or stop tags change.

## Read-only checks

From the project root, use the first check before generation and the remaining checks with the installed candidate packet.

```sh
node scripts/field/whitney/check-stops.mjs --source
node scripts/field/whitney/check-stops.mjs --packed
node scripts/field/strong/town/scan.mjs --strong --whitney --summary
node scripts/field/whitney/stop-ortho.mjs
PYTHONDONTWRITEBYTECODE=1 .cache/roof-scan/venv/bin/python scripts/field/whitney/stop-supports.py
```

The two evidence checks read previously obtained material in .cache/strong-town, .cache/roof-scan and .cache/whitney-survey. They never download missing files. The geometry checker pins the trigger and support coordinates, tests inward lane contact, verifies every physical corner, area, winding and grade contact in cell (4,7), and rejects surviving old bars. It replays the approach-selection filters along the actual road centerlines in both directions at 25 cm intervals. That replay verifies eligibility only. Native driving remains the final test for stopping, departure, sign visibility and collisions.
