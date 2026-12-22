# Front garden at 4623

The town mapped three small trees which the prior generic forest pass omitted. The replacement preserves other trees and the 1014 retaining wall. The new crowns live in the near-cell mesh. They do not add gameplay obstacles, terrain paint or a second set of tree instances. Off the path a player can walk through these decorative stems.

## Evidence

The point positions come from the [Town of Amherst 2009 landbase](https://www.arcgis.com/home/item.html?id=8ac63f8b93674729b2c7c0a3bb53ac39) TREE layer, © Town of Amherst, University of Massachusetts Amherst and Infotech Enterprises Ltd., [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Coordinates use the project transformation in scripts/amherst_2009.py. Precision here serves repeatable placement. The real-world survey has lower precision.

The USGS 2015 MA QL1 project identified in src/neighborhood-roofs.json independently supports all three trees. A plane fit to classified ground returns within 3.5 m accounts for slope at each point. Candidate canopy returns are class 1 elevations more than 0.4 m above that plane within 2.25 m horizontally. The search radius is a sampling choice. Counts can include unrelated objects, especially at crown edges.

| TREE | X and Z in metres | Ground and candidate returns | P94 height | Mesh height | Mesh radius | Convex plan area |
|---|---|---:|---:|---:|---:|---:|
| 6798 | 467.77893, −1351.59254 | 139 and 25 | 2.228 m | 2.178 m | 1.355 m | 3.677 m² |
| 6321 | 464.23125, −1345.82293 | 131 and 67 | 2.958 m | 2.852 m | 1.727 m | 8.074 m² |
| 6797 | 474.34560, −1329.54076 | 124 and 67 | 3.029 m | 2.982 m | 1.862 m | 8.843 m² |

The ten sectors per crown use measured P90 reach and P15/P80 local heights. Only sector 8 of 6798 lacked returns and was interpolated. Branch lengths taper inward to give ragged edges and prevent broad overhangs. Mean absolute differences by sector are 0.25–0.29 m horizontally and 0.09–0.18 m vertically, comparing measured P90 reach and P80 height with the mesh extent and P95 height. Precise branch shape, species, palette and density are interpretations. The evidence supports historical growth. Spring 2025 orthophotos do not establish continued survival or exact dimensions.

## Verification

Use the GIS Python from the project root. The checker accepts a staged Unity/Assets directory in place of the default live asset directory. For incremental packs it resolves unchanged grading data from the active project. It needs the same cached 2009 town data and USGS orchard.npy as the site measurement script.

~~~sh
.cache/alignment/tools/bin/python -IB scripts/field/ridge/check-garden.py
~~~

The test verifies all 6,414 triangles and colors against a single packed occurrence, buried roots, tree-to-tree spacing, measured crown bounds, the full walk, drive, house, stoop and wall. It checks the 35 submitted camera axes. The two high western distance shots cross 6321 in plan, with over 8.37 m vertical clearance. Minimum crown envelope distance from the driveway is 2.929 m, walk 6.646 m, and house 2.914 m. Drive and turn camera axis clearances are at least 1.642 m and 7.333 m. An unobstructed aim line does not measure visibility across the whole image.

## The sloping lawn and wall 1014

The apparent open boxes by the bay were a segmented approximation of a retaining wall. The landbase identifies WALL 1014 as RETWALL. Its [survey packet](setback.json) records the 34 unsimplified vertices under `plan.retain.wall1014`. [The wall model](wall.mjs) follows those points. Shared mitered edges keep the coping continuous around the bends. The 18 existing collision spans use the earlier simplified line and retain their original 412 mm width. They can differ slightly from the visible curve.

The table uses the same 2015 point cloud as the trees. Values are medians for class 2 ground returns in the building's [local frame](plan.json), in metres above the site datum at game Y −16.74 m. The window limits are lower-inclusive and upper-exclusive. The coordinate v increases toward Cherry Lane.

| Local u | Local v | Ground returns | Median rise |
|---|---|---:|---:|
| 0.05 to 2.50 | 13.00 to 14.00 | 6 | 0.450 m |
| −0.25 to 2.50 | 15.50 to 17.25 | 19 | 1.070 m |
| 4.00 to 6.35 | 13.00 to 14.00 | 8 | 0.385 m |
| 4.00 to 6.35 | 15.50 to 17.25 | 13 | 1.020 m |

These differences support retaining higher ground streetward of the house. The samples do not resolve the exact coping height or masonry. The cap rises from 1.056 m to 1.114 m above datum along the vertex sequence, about 4 cm above the higher grass medians. At either end the cap follows the existing game grade wherever that would leave less than 68 mm exposed at the center. The former wall extended about 60 cm above the banks even at the tips. The new cap is 418 mm wide with 12 mm recessed joints. Material, width, course pattern and reveal remain interpretations. No terrain or navigation edits are needed for this change.

## Low planting at the entry and bay

[The border mesh](border.mjs) sits within the unpaved strip beside PWALK 2047 and the existing mulch beneath the angled bay. In the garage-side window u −4.80 to −3.40 and v 5.18 to 5.97, two ground returns have median rise 0.465 m. A single class 1 return near (−4.33, 5.60) is at 0.64 m. This is weak evidence for low growth. Under the bay at u 6.20 to 12.00 and v 11.31 to 12.70, 25 ground returns have median rise 0.43 m and there are no class 1 returns. Neither patch establishes specific planting. The sixteen low leaf clumps and 73 pieces of autumn leaf litter are artistic details. No new hedge, flower box or tree is inferred from these returns.

The 1,490 border triangles clear the surveyed path by at least 0.778 m, the driveway by 5.699 m, the house by 0.248 m and the steps by 3.356 m. The tallest tips reach about 0.411 m above the draped terrain. The bay camera centerline passes over these low leaves with 2.416 m vertical clearance. Both the retaining wall and border use the existing near cell. At 432 m and 59° vertical field of view in 1080p, a 0.53 m exposed wall or shorter planting projects to about 1.2 pixels or less.

## Regeneration and preservation

The full generator calls `frontBeds`, then `ridgeBorder` and `ridgeGarden` at structure 4623. [The shared yards generator](../../gable-gardens.mjs) emits `wall1014` only for the matching wall ID, kind and first coordinate, retaining the original collision spans. [The incremental generator](pack.mjs) invokes the same three modules and replaces only the old wall span of 1,716 faces in the Hearth yard mesh. [The independent packed check](guard63.py) replays the border and wall, verifies the cap joins and footings against the survey and grade, and checks surrounding geometry for drift.
