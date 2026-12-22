# Whitney Street crossings at Main Street

The crossing generator fits two pairs of historical paint lines to the road and sidewalk boundaries. Rung positions come from newer imagery. Precise in-game clearances below describe the model. Actual street dimensions and present-day legal controls remain uncertain.

## Evidence and fit

The [2009 Amherst landbase](https://www.arcgis.com/home/item.html?id=8ac63f8b93674729b2c7c0a3bb53ac39) records TOA09_PAVE_MARK 13035 and 13036 between SWALK 5306 and 5171 on the north arm, and marks 13037 and 13038 between SWALK 5134 and 5121 on the south arm. © Town of Amherst, University of Massachusetts Amherst and Infotech Enterprises Ltd., [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The generator projects these four alignments into local metres east and south, treats them as paint centres, and clips against ROAD 5 inset by 100 mm. This leaves space for the asphalt shading near the corners. The straight portions stop on curved lips, which shortens the outer two north bars. The inner edges of the rails and the ends of the bars share vertices.

The [spring 2025 MassGIS orthophoto](https://www.mass.gov/info-details/massgis-data-2025-aerial-imagery) from the Commonwealth of Massachusetts suggests the following local stations. The figures use image pixel centres and a 0.22 m approximate ground sample interval. Rounding to centimetres facilitates repeatable tests.

| Measurement | North arm | South arm |
| --- | --- | --- |
| Reference x | 537.50 | 531.00 |
| Image rail centres in z | 1573.18 and 1575.24 | 1585.87 and 1588.03 |
| Historical rail centres in z at the same x | 1573.79 and 1575.52 | 1587.32 and 1588.91 |
| Image bar centres in x | 530.76, 532.54, 534.36, 536.24, 538.06, 540.05, 541.86, 543.80 | 530.13, 531.91, 533.87, 535.88 |
| Image bar contrast over flanks in luma units | 52, 46, 35, 43, 58, 57, 68, 52 | 90, 62, 39, 23 |

Both survey dates are retained. Using the 2009 alignments places paint centres about 0.28 to 0.61 m south of the raw image peaks on North Whitney and 0.88 to 1.45 m south on South Whitney, keeping each aligned with its own sidewalk. The two image spacings differ from the survey. The source cannot separate registration error from later repainting. No town-wide image shift is applied.

The eight northern peaks are distinct. On the south arm the first two are strongest, and the model infers two more from the regular spacing of weaker peaks in shadow. Candidate extremes near x528 and x537.6 are ambiguous, so the four-bar reconstruction could omit a worn or hidden end bar. The common 380 mm rail and rung widths are estimates based on blurred profiles. Apparent widths at half contrast vary from 0.38 to 0.67 m. The first northern station moves 10 mm east to keep a triangle from collapsing at game precision. All rungs are clipped to the two measured rails or the surveyed mouth. The game makes no additional crosswalk across Main here.

## South Whitney through markings

[OSM way 9058834](https://www.openstreetmap.org/way/9058834), game road 963, runs 305.78 m from Main to College via Sunrise. © OpenStreetMap contributors, [ODbL](https://www.openstreetmap.org/copyright). The current generator omits automatic longitudinal markings and neutral shoulder highlights on this way. Before the change, the pale and dark shoulder strips crossed 0.2791 and 0.1070 square metres respectively of the reconstructed southern ladder. The filter in [street.mjs](street.mjs) checks the exact way ID. Both approach stop lines are independent of this filter. The game keeps the Main Street through markings. The College junction is outside this paint reconstruction.

The 2025 check samples a quarter-metre grid along the South Whitney road. It keeps 1,080 of 1,223 samples with centre luma between 105 and 180, and searches for yellow contrast within 1.2 m of the centre and narrow white peaks 1.8 to 3.7 m to either side. The median yellow contrast is 1.60 against 10.49 for a marked part of Main Street. Median edge contrasts are 3.54 and 8.12 against 22.23 for a white stripe on Strong Street. All complete 20 m blocks have medians at or below 3.90 for yellow and 12.50 for edge contrast. These comparisons support an unstriped surface. Tree cover, shadows and wear limit certainty. This is an inference over the full route.

## Verification

Run these commands from the project root. The Python checks require the local 2009 Amherst landbase and the Whitney release snapshot. The imagery check verifies 15 local SHA-256 hashes for [level 19 tiles](https://www.arcgis.com/home/item.html?id=a3bbd504c80746ac9aedc7b5ca4e0d00). It accepts a folder of original column-row.jpg tiles as an optional argument. No photographs are included with the game.

~~~sh
node scripts/field/junction/check-ortho.mjs
.cache/alignment/tools/bin/python -IB scripts/field/junction/check-register.py
.cache/alignment/tools/bin/python -IB scripts/field/junction/check-crossings.py Unity/Assets
~~~

The registration check reconstructs the polygon cuts. The packed check invokes the production cutter through [inspect.mjs](inspect.mjs) and requires exactly one matching sequence in each paint page. It verifies 170 north and 106 south faces, winding, eight and four transverse runs at the test axes, no overdraw, no shoulder collisions and at least 98 mm of separation from the historic walk and road boundaries. The remaining white paint clears the north crossing by at least 1.86 m and the south crossing by at least 1.31 m in the tested pack.
## Pavement and sidewalk fit

The [2009 Amherst landbase](https://www.arcgis.com/home/item.html?id=8ac63f8b93674729b2c7c0a3bb53ac39) records ROAD 5 and SWALK 5306, 5171, 5134 and 5121. © Town of Amherst, University of Massachusetts Amherst and Infotech Enterprises Ltd., [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [survey-ground.py](survey-ground.py) clips the source polygons and preserves the game’s existing road alignment. The [signed edge field](return.mjs) follows the historic boundary across the intersection and blends back into the game’s road width over 10–14 m on the approaches. At the southwest corner the survey puts the edge about 3 m west of the former game surface. Existing opaque road pixels still take precedence where the modeled street extends beyond the survey, especially on the east edge of South Whitney. These measurements describe a reconstruction. Private drives and walks keep their original samples.

On the north edge of Main Street, two automatic shoulder highlights overlaid the new sidewalk. The former 50 mm raised band intersected 5.218 m² of SWALK 5306 and the 12 mm band intersected 7.159 m². The remaining 0.335 m² fell on the road return. Omitting those 77 triangles from this side of the link removes the artificial edge while retaining the through markings. The nearest remaining shoulder band clears the sidewalk by 211 mm.

Use the project Python environment with assertions enabled. Run [check-shoulders.py](check-shoulders.py) to check the historical words and current surface separation. [check-junction-ground.py](check-junction-ground.py) checks the projected paint, nominal through-lane tire envelopes, public walk masks, grip and vegetation eligibility. The minimum straight-line tire clearance to a loose sample is 0.710 m. A turning or drifting vehicle can cross that boundary.
