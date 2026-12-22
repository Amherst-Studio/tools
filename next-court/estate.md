# Village Park housing before the East Court release

This report describes the frozen Courtyard build. [Structure 3528 has since been replaced](README.md). The [current contacts](../../output/east-report/estate.json) are generated separately.

Source data are the local OpenStreetMap extract in `.cache/east.osm`, the TOA09 Amherst municipal basemap and the packed 3531 preview. This is an offline geometric comparison. It does not assert present-day obstruction or successful gameplay. See the project credits for source terms.

The residential boundary is OSM way 708154947. Twenty-eight buildings carry both 497 East Pleasant Street and unit lists with 200 entries in total. An unaddressed building, way 217241194, was excluded. The first court replacement already removed one generic storefront. Of 11 remaining storefronts, 10 use model 41 and one uses 40. Ten other buildings use generic house placements. The four rows marked fixed have no generic instance at the anchor. Their visual style is unverified.

Town outlines were associated by largest overlapping area ratio. Each of these 28 address matches yielded exactly one overlapping town building. The index and anchor columns are from src/map.json. Treat court and village rows as existing authored sites. Before editing, re-read the actual packed indices as rows shift on each replacement.

Path flags count stretches of the recorded TOA09 SWALK_CL centerline covered by packed wall geometry outside a 2 cm tolerance around the town wall. Differences shorter than 5 cm were ignored. Polygon flags use TOA09 SWALK, threshold 0.05 m². Eighteen buildings have at least one centerline flag, affecting 59 distinct records. Twenty have polygon flags, affecting 44 distinct records. The original extract predates the game’s 2025 imagery by 16 years and not all of these paths are rendered. A flagged passage needs independent confirmation.

## Highest priority

Inspect 3528 next to the northeast side of the first court. Its geometry covers portions of two bituminous paths and three entrance paths. The second nearby storefront 3525 blocks parts of three mapped private centerlines. The adjacent authored sites 3532 and 3530 have lower overlap mismatch and no path flags in this screen.

| Town | OSM | Game index | Position in metres | Representation | Collider IoU | Lines | Polygons |
|---|---|---|---|---|---|---|---|
| 3531 | 217241442 | 22221 | 124.9, -474.8 | First court | 1.000 | 0 | 0 |
| 3532 | 217241392 | 22188 | 146.3, -489.2 | Existing Village model | 0.887 | 0 | 0 |
| 3525 | 217241480 | 22253 | 104.8, -436.6 | Storefront 41 | 0.630 | 3 | 3 |
| 3528 | 217241365 | 22164 | 152.4, -461.4 | Storefront 41 | 0.453 | 5 | 4 |
| 3519 | 217241461 | 22238 | 130.8, -437.0 | House 30 | 0.576 | 1 | 1 |
| 3530 | 217241334 | 22136 | 170.7, -483.6 | Existing Village model | 0.908 | 0 | 0 |
| 3515 | 217241424 | 22212 | 141.8, -406.5 | Storefront 41 | 0.644 | 3 | 3 |
| 3514 | 217241484 | 22257 | 114.1, -398.7 | House 26 | 0.730 | 1 | 2 |
| 3527 | 217241286 | 22094 | 207.9, -457.6 | Fixed | 0.739 | 0 | 0 |
| 3508 | 217241315 | 22118 | 175.5, -391.9 | Fixed | 0.684 | 0 | 1 |
| 3502 | 217241453 | 22231 | 124.6, -373.1 | House 36 | 0.595 | 3 | 2 |
| 3500 | 217241404 | 22198 | 148.6, -360.5 | Storefront 41 | 0.702 | 5 | 2 |
| 3520 | 217241295 | 22102 | 223.0, -432.9 | Storefront 41 | 0.766 | 3 | 4 |
| 3501 | 217241323 | 22126 | 177.2, -369.1 | House 32 | 0.609 | 0 | 1 |
| 3526 | 217241244 | 22058 | 244.2, -452.2 | Storefront 41 | 0.822 | 1 | 2 |
| 3498 | 217241336 | 22138 | 174.7, -339.0 | Storefront 41 | 0.591 | 0 | 0 |
| 10819 | 217241393 | 22189 | 149.9, -325.5 | House 60 | 0.500 | 5 | 1 |
| 3516 | 217241185 | 22001 | 264.7, -416.4 | Storefront 41 | 0.717 | 2 | 2 |
| 3524 | 217241175 | 21991 | 284.7, -437.1 | Storefront 41 | 0.762 | 5 | 6 |
| 3510 | 217241189 | 22005 | 258.3, -382.9 | Storefront 40 | 0.696 | 4 | 1 |
| 10816 | 217241276 | 22084 | 210.2, -326.5 | House 30 | 0.647 | 4 | 5 |
| 10812 | 217241360 | 22161 | 170.6, -309.6 | House 35 | 0.688 | 2 | 2 |
| 10809 | 217241301 | 22107 | 199.7, -306.9 | House 52 | 0.717 | 0 | 0 |
| 3499 | 217241191 | 22007 | 270.0, -364.1 | Fixed | 0.655 | 0 | 0 |
| 10814 | 217241248 | 22062 | 236.0, -319.3 | House 33 | 0.419 | 3 | 1 |
| 3506 | 217241165 | 21983 | 288.7, -382.2 | Fixed | 0.659 | 0 | 0 |
| 3513 | 217241145 | 21965 | 306.0, -404.5 | House 33 | 0.541 | 2 | 1 |
| 3497 | 217241069 | 21898 | 352.3, -325.3 | Storefront 41 | 0.769 | 8 | 6 |

Run `.cache/alignment/tools/bin/python -B scripts/next-court/estate.py` from the project root to refresh the geometry screen. The [JSON results](estate.json) include exact contact rows, centerline IDs and overlap measurements.
