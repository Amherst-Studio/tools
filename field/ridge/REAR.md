# Rear of 116928_906223

The rear platform wraps the angled bay of building 4623. It has two measured height bands and two opposing stair runs. All heights below are metres above the game's house datum −16.74 m, which corresponds to 78.26 m in the USGS crop. The local coordinate frame starts at (485.9, −1345.3) with yaw 1.3042073 rad. Positive v points toward Cherry Lane.

## Evidence

* The [Amherst 2009 landbase](https://www.arcgis.com/home/item.html?id=8ac63f8b93674729b2c7c0a3bb53ac39) supplies the actual polygons. DECK 6032 covers 31.549 m². STAIR 7761 covers 2.479 m² and STAIR 7764 covers 2.349 m². The smaller end wraps the angled bay, making a rectangular replacement inaccurate. © Town of Amherst, University of Massachusetts Amherst and Infotech Enterprises Ltd., [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The project transformed the EPSG 2249 geometry into local metres, split it into modeled levels and triangulated it. Digits beyond centimetres keep shared edges joined.
* [USGS 2015 lidar](https://usgs-lidar-public.s3.amazonaws.com/USGS_LPC_MA_ME_MA_QL1_UTM18_L1_2015_LAS_2018/ept.json), public domain, came from the existing orchard crop. Of 154 samples over the deck, the protected central sample uses unclassified final returns 18 cm or more inside the outline, with v above −10.04, u below 12.65 and local heights between 0 and 1.26 m. This reduces sensitivity to guards, vegetation and eaves. The two medians below are observations. The dividing line at u=7.98 m is a fit between bands. The survey does not resolve its exact position or prove that the step is perfectly straight.
* [MassGIS spring 2025 imagery](https://www.mass.gov/info-details/massgis-data-2025-aerial-imagery) sampled via the four [registered local tiles](setback.json) shows a tan feature on the east side of the building. The upper interior has median weighted brightness 155 across 241 pixels. The 291 lower pixels have median 115, similar to the adjacent lawn at 114. Branches and shadows reduce confidence in the southern outline and stair details. The image cannot establish stair count, finish or contemporary condition. No pixels were used as game materials.

| Zone | Lidar sample | Model |
| --- | --- | --- |
| 6032 near rear door | 25 returns, 5th to 95th percentile 0.772–0.856 m | +0.830 m |
| 6032 south end | 34 returns, 0.670–0.734 m | +0.700 m |
| 7761 toward +u | 7 central returns, fitted slope −0.724 m/m | 12 treads, 13 rises of 0.1781 m to grade −1.615 m |
| 7764 toward −u | 6 central returns, fitted slope +0.741 m/m | 11 treads, 12 rises of 0.1763 m to grade −1.286 m |

The central stair samples are unclassified final returns within 0.33 m of the axis, below 1.5 m. Their median absolute differences from the modeled steps are 0.078 m on 7761 and **0.291 m on 7764**. The median ground-minus-game elevation within 1.4 m of the toes is +0.021 m over 16 ground returns and **+0.340 m over nine** respectively. The shorter stair has been extended vertically to meet the existing ground. A future terrain correction there should refit the run and its walking checks together. The present stair counts, individual spacing, balustrades, supports, boards and door position are interpretations. The game geometry preserves the 2009 boundaries and does not alter the terrain.

## Reproduction

Run from the repository root with the existing alignment environment, Node dependencies and source caches. Neither command writes game data.

~~~sh
d=scripts/field/ridge
.cache/alignment/tools/bin/python -IB "$d/rear-survey.py" | cmp - "$d/rear.json"
.cache/alignment/tools/bin/python -IB "$d/check-rear.py"
~~~

The second command remeasures against the original geometry, checks the aerial tile hashes, and evaluates the rear model independently in Float32. Its 59 slot −30 walking faces cover 36.3762 m². The symmetric difference from the three original polygons is 0.000231 m². Nine narrow rail colliders leave a minimum horizontal clearance of 0.375 m along v=−11.087 m and 0.317 m on the approach to the door ending at (5.68, −8.15). The vertex-coloured boards sit 6 mm above the walking faces. These checks do not certify a packed player, camera views or real-world safety.

## Stair support correction

The first player captures showed paired dark triangles breaking through the step tops. The sloping rods extended 98–149 mm above the walking faces along the flights. Four rectangular timber stringers now follow the measured footprint and modeled rise. Each low end fits inside the first riser and each upper end extends 105 mm into the deck. The 76 × 222 mm section and finish are design choices. The revised check clips each emitted support triangle to each tread interval, so it checks all 46 timber-to-tread contacts instead of testing only the beam ends. After Float32 conversion the highest point under each tread is 41.96–42.03 mm below the walking surface, inside the modeled riser depth. The same check rejects the earlier geometry. The 59 walking faces and nine rail colliders remain unchanged.
