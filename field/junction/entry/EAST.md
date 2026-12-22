# Southeast corner of Main and South Whitney

The [2009 Amherst landbase](https://www.arcgis.com/home/item.html?id=8ac63f8b93674729b2c7c0a3bb53ac39) supplies structure 9460, private walks 5116 and 5060, paved driveway 2471, retaining walls 2555 and 3997, and hedge line 5087. © Town of Amherst, University of Massachusetts Amherst and Infotech Enterprises Ltd., [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The model projects the records to metres with its local origin at the northwest corner, x 545.5009 and z 1599.4354. All ten recorded footprint corners define the collision polygon. The hedge line remains a survey reference.

Seven roof planes use 1,566 selected [2015 USGS lidar returns](https://usgs-lidar-public.s3.amazonaws.com/USGS_LPC_MA_ME_MA_QL1_UTM18_L1_2015_LAS_2018/ept.json). The two main planes and two lower planes intersect at their respective ridges. The west porch, short connecting volume and low rear roof have individual slopes. Fitting residuals range from 0.028 to 0.058 m RMS. The chosen vertical reference of 66.87 m corresponds to the game grade at local (1.42, −1). Ground returns vary around the entry. The 30 ground-class points within local u −1 to 2 and v −2 to 0 have a 66.865 m median, while seven points on the walk near v −1.6 have a 66.99 m median. The reference, eave lengths and junction allowances are approximate. Numerical agreement with the fitted planes describes reproduction of the model only.

The walk widths at the two walls are approximately 0.94 m and 0.93 m. The front flight has three tread tops up to 0.524 m above the reference, and the west flight has four up to 0.384 m. The first-rise calculation assumes a 30 mm lift above grade. At the rear, two west-facing door thresholds follow the sloping drive across twelve strips per bay. The drive supports this placement, but the number and style of doors are inferred. Steps, handrails, wall heights, panel details, shutters, windows, lights, materials and colours are architectural interpretation. The entrance checks do not imply functional interiors.

From the repository root, reproduce the survey and fit against the existing local caches, then check the generated mesh.

~~~sh
d=scripts/field/junction/entry
.cache/alignment/tools/bin/python -IB "$d/trace9460.py" | cmp - "$d/east9460.json"
.cache/roof-scan/venv/bin/python -IB "$d/fit9460.py" | cmp - "$d/planes9460.json"
node "$d/check-9460.mjs"
~~~

The mesh test checks Float32 geometry, roof coordinates and texture alignment, both ridge seams, the connector overlap, 18 west-wall ray intersections, the collider, stair surfaces, threshold faces and a 0.24 m approach radius against both walk polygons. A total of 7,344 samples across the two garage aprons test terrain clearance. These tests cover geometry and surveyed contacts. Player movement, collision response and visual appearance require separate inspection in the native game.
