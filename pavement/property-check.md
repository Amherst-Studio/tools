# Cherry Lane house preservation

The test protects all nine authored properties and the loop island. It reads the same assets Unity consumes. Each packet includes nearby street or yard details, so a packet count includes more than the building shell. No owner or resident data is used.

## Reproduce

Run these commands at the repository root. Node 22 and the paired JSON signature file are sufficient for the first command. The second reads the original Daybreak assets too.

```sh
node scripts/pavement/property-check.mjs
node scripts/pavement/property-check.mjs --before .cache/daybreak-release/Unity/Assets --report properties.json
```

Use `--after` to choose another unpacked Unity Assets directory. Review future changes as individual triangle and collider deltas against the named properties. A replacement count or an updated whole-file digest alone cannot establish preservation.

## Results

- At **175 Cherry Lane**, all 12 building and porch colliders and the entire structure stayed unchanged. Six fallen leaves in the nearby verge moved vertically by 44.7–106.4 mm. The paired 12 triangles kept their exact horizontal coordinates and colors. Their height changes agree within 0.02 mm with the five sidewalk corrections. The cuts at (645, −1050), (645, −1047), (648, −1044), (651, −1041) and (654, −1038) were −50, −274, −276, −300 and −246 mm. Stored leaf coordinates and measured changes are in the reference JSON.
- At **174 Cherry Lane**, town structure **4592**, the three colliders, building anchor, roof and window surfaces match. The main fascia and gutter were each split around the projecting entrance bay. Eight triangles left and twenty entered each surface. Eight five-sided drainpipe legs gained outward-facing feet conforming to the ground. The corresponding pipe changes were 80 removed and 160 added. Together this accounts for every 96 removed and 200 added faces. The unchanged end faces on the fascia and gutter are included in the common count.
- The **southern curb** replaced 35 triangles from the packet anchored on **167 Cherry Lane** and 37 from the shared island packet. The 688 replacement triangles are in the 167 packet. They comprise a 16.876 m return with 84 cross-section intervals and two retained straight blocks moved out 6 mm. All changed vertices use curb material −14. The house and driveway geometry at 167 are unchanged. The return follows the 2009 town pavement boundary in the middle with inferred connections at either end. It does not change the opposite driveway.
- Six remaining property packets match completely. All 33 building and porch collision rectangles, all nine world entries, LoopPlants.json and YardSurface.bytes match. In total 263,877 triangles are unchanged. The island went from 32,057 to 32,020 triangles. The complete loop went from 264,057 to 264,777.

## Stable identifiers and transforms

World entries store metres east, up and south, yaw in radians and the scale triple. These are the actual instance values in world.bin. The authored roof reference base and yaw can differ and are preserved separately in property-signatures.json. The home uses the packed pose. All packet vertices are already world-space coordinates. A packet index is zero-based. Each stable key below is the MassGIS building record. Its anchor falls within the listed town building and one independently addressed OpenStreetMap building polygon.

| Cherry Lane | Town structure | OSM way | Record key | Packet | Tile | Model | Position | Yaw | Scale | Drive | Boxes | Daybreak | Unchanged | Current |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 175 | 4572 | [217240410](https://www.openstreetmap.org/way/217240410) | 117100_905895 | 2 | 4,-8 | 39 | 662, -12.367, -1016 | -2.851 | 1.475, 1, 1.282 | 1077 | 12 | 57378 | 57366 | 57378 |
| 174 | 4592 | [217240362](https://www.openstreetmap.org/way/217240362) | 117128_906011 | 1 | 4,-8 | 36 | 687.9, -19.372, -1133.8 | 0.253 | 1.281, 1, 0.755 | 1091 | 3 | 22037 | 21941 | 22141 |
| 183 | 4571 | [217240326](https://www.openstreetmap.org/way/217240326) | 117144_905893 | 0 | 4,-8 | 27 | 705.4, -15.567, -1016.6 | 2.907 | 1.206, 1, 0.8 | 1078 | 2 | 23345 | 23345 | 23345 |
| 167 | 4576 | [217240487](https://www.openstreetmap.org/way/217240487) | 117054_905929 | 4 | 4,-8 | 29 | 616.1, -11.066, -1051.1 | 3.728 | 1.463, 1, 1.118 | 1082 | 2 | 23965 | 23930 | 24618 |
| 190 | 4579 | [217240281](https://www.openstreetmap.org/way/217240281) | 117181_905945 | 7 | 5,-8 | 35 | 742.5, -19.225, -1069.5 | 1.535 | 1.356, 1, 1.127 | 1083 | 3 | 23730 | 23730 | 23730 |
| 161 | 4582 | [217240558](https://www.openstreetmap.org/way/217240558) | 117026_905962 | 6 | 4,-8 | 28 | 586.6, -11.089, -1082.9 | -2.752 | 1.156, 1, 1.227 | 1085 | 4 | 16651 | 16651 | 16651 |
| 182 | 4591 | [217240294](https://www.openstreetmap.org/way/217240294) | 117164_906002 | 8 | 5,-8 | 33 | 723.7, -20.447, -1126.1 | 0.571 | 1.344, 1, 1.345 | 1090 | 2 | 15932 | 15932 | 15932 |
| 168 | 4593 | [217240423](https://www.openstreetmap.org/way/217240423) | 117091_906012 | 3 | 4,-8 | 26 | 651.4, -18.482, -1132.4 | 0.37 | 1.056, 1, 1.209 | 1094 | 3 | 31765 | 31765 | 31765 |
| 156 | 4594 | [217240499](https://www.openstreetmap.org/way/217240499) | 117050_906015 | 5 | 4,-8 | 36 | 609.9, -16.296, -1137.4 | -0.272 | 1.306, 1, 0.909 | 1092 | 2 | 17197 | 17197 | 17197 |

## Test boundaries

The verifier checks complete packet coverage with no duplicates and recomputes every triangle’s nearest anchor. It pairs the exact three little-endian position floats with the three shader floats at each corner. A shader triple is either linear color or a material ID plus UV coordinates. Two SHA-256 multisets protect each packet. One sorts all six-float corners. The other sorts whole triangles after cyclically rotating each to its least byte string, preserving winding, connectivity and multiplicity. Only storage order and cyclically equivalent triangle starts may change. Each direct comparison also protects the exact removed, added and common triangle multisets. The diagnostic location bounds do not authorize future changes inside those bounds.

Building instances and all boxes within 14 m of each anchor are checked in the source and adjacent tiles. Each listed property is required to match its own pose, dimensions, yaw, collider count and ground-level collision records. LoopPlants.json additionally covers the separate lot stairs, rails, parking, hoop and planting definitions. A visual or gameplay change caused by other assets, runtime materials, lighting, culling or controls still requires its own review.

Town structure identifiers come from the [Town of Amherst 2009 Landbase](https://www.arcgis.com/sharing/rest/content/items/8ac63f8b93674729b2c7c0a3bb53ac39/data). The links above identify the source of the street numbers in the cached map extract. [© OpenStreetMap contributors, ODbL](https://www.openstreetmap.org/copyright). The reference file records the source digests. The fitted trim and planting details are interpretations for the game.
