# Main Street public walks at North and South Whitney

The [2009 Amherst landbase](https://www.arcgis.com/home/item.html?id=8ac63f8b93674729b2c7c0a3bb53ac39) provides the four bituminous sidewalks and curved crossing edges. © Town of Amherst, University of Massachusetts Amherst and Infotech Enterprises Ltd., [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The game converts EPSG 2249 to local metres east and south with scripts/amherst_2009.py, drops the repeated closing point and retains every original station in walk-orig.json. The active geometry uses the following portions. Index ranges are zero based and inclusive.

| Corner | TOA09 SWALK | Stations used | Local continuation |
| --- | --- | --- | --- |
| NW | 5306 | 0–47 | Runs along both arms to DRIVEWAY 2523 and 2541. |
| NE | 5171 | 4–12 | Ends at a pair of measured stations near x 567, west of the next cell. |
| SW | 5134 | 1–19 | Ends at the measured pair near x 499 and at DRIVEWAY 2475. |
| SE | 5121 | 0–12 | Meets DRIVEWAY 2493. |

The NE and SW cuts set the limits of this local pass. The original public walks extend beyond them. The four fitted lips preserve the ROAD 5 boundary. [Paint evidence](PAINT.md) explains the registration discrepancy in the 2025 imagery. The available measurements cannot establish a present-day kerb profile or tactile-panel layout here. No extra raised kerb or panel is assumed.

The in-game surface uses asphalt material −28. Each panel follows the same 3 m terrain facets as the vehicle. A 12 mm lift at the crossings rises to 35 mm along the walks and returns toward 12 mm at remote ends. This is a visual modeling choice. Side faces close the exposed edges and the ground mask prevents grass from emerging through the path. The height field is unchanged.

## Checks

Run the packed test from the project root. The optional survey check rereads the hash-verified town archive.

```sh
.cache/alignment/tools/bin/python -IB scripts/field/junction/check-walk.py --survey
```

The test compares the two packed world cells with the four measured rings. It verifies winding, area, all 333 exposed edge joins, asphalt coordinates, contact against grade at face corners and centroids, clearances to paint, and both centerlines with 0.40 m offsets on each side. In the validated pack the four walks cover 237.148 m². The closest paint separations are 98.74–100.04 mm. The maximum difference from design lift is 0.014 mm. These are numerical tolerances within the game.

## Elevation limitations

[2015 USGS lidar](https://usgs-lidar-public.s3.amazonaws.com/USGS_LPC_MA_ME_MA_QL1_UTM18_L1_2015_LAS_2018/) provides a ground check independent of the walk design. The records in support-source.json identify the blocks. For each endpoint on the crossing axes in crossings.json, fit height as a linear function of local east and south to non-withheld class 2 returns within 0.94 m. Compare the fitted heights at the center of each sample disc with the unchanged game terrain at the same horizontal locations.

| Arm | Endpoint x pair in metres | Return counts | Observed eastward fall | Game fall |
| --- | --- | --- | --- | --- |
| North | 528.311 to 546.649 | 31 and 37 | 0.733 m | 0.901 m |
| South | 526.050 to 538.450 | 34 and 32 | 0.474 m | 0.593 m |

The terrain around x 533.8 and z 1548 has a steep local gradient of about 21.17%, almost 26 m north of the crossing. The walk adds less than 0.39 percentage points of grade anywhere. These static checks do not evaluate camera motion, certify accessibility, or confirm current street conditions.
