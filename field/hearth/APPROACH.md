# From the driveway to the Cherry Lane porch

The [Town of Amherst 2009 landbase](https://www.arcgis.com/home/item.html?id=8ac63f8b93674729b2c7c0a3bb53ac39) shows a curved side entrance on the 175 lot. The private walk leaves paved driveway 1077, turns past two retaining walls, and follows the gallery to the front steps. The survey contains no separate walk from this entrance straight across the lawn to the public sidewalk. Town geometry © Town of Amherst, University of Massachusetts Amherst and Infotech Enterprises Ltd., [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

[approach.json](approach.json) preserves the projected survey vertices in the house frame at local world (662, −1016), yaw −2.851 radians. Positive v points toward Cherry Lane.

| Record | How it is used |
| --- | --- |
| SWALK 2428, PWALK | The 20.2728 m² polygon defines the new walk including the portion beneath the stairs. The four drive-side vertices extend 24 mm into existing asphalt for a watertight joint. |
| SWALK_CL 6408 | The 11.395 m centreline places the underlying yard mask. The driveway contact lies at u −7.055, v 7.614. The porch end lies at u 2.628, v 6.865. |
| WALL 1405 | A 5.575 m side run follows the recorded line with 220 mm coping. The preceding approximation omitted approximately 1.64 m at the garage end. |
| WALL 1406 | A 1.586 m return follows the inner edge of the coping to leave room for the lattice and turn in the walk. |
| STRUCTURES 4572 | Existing 175 house, OSM [217240410](https://www.openstreetmap.org/way/217240410), © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. The walk change preserves the established main and garage roofs, stair caps and mapped drive. |

The 55 textured triangles follow the same 3 m grade grid as the underlying terrain. The 36 mm walk lift clears the driveway by 10 mm. The first packed test covers 99.9986% of the survey area. Intersection over union rose from 0.5280 to 0.9984. The old pad and curved strip overlapped by 2.187 m². The refit has no overlapping walk faces. The planting bed and coping have no overlap with the finished path. The narrowest wall-to-walk gap in plan is 37.8 mm.

The four planted shrubs and three clusters of hydrangeas now flank the lawn side of the walk. The 17 hostas and 23 edging stones along the porch fit the narrower foundation bed. Seventeen displaced grass tufts remain on the same lot. The garage-side downspout ends inside the retaining return. These positions, the rendered path material, stone courses, heights and widths are design choices. The [spring 2025 Massachusetts imagery](https://www.mass.gov/info-details/massgis-data-2025-aerial-imagery) shows lawn and a driveway. Shadows obscure the exact side path finish and plant placements. The model retains the established grade and house elevations. [2015 USGS lidar](https://usgs-lidar-public.s3.amazonaws.com/USGS_LPC_MA_ME_MA_QL1_UTM18_L1_2015_LAS_2018/ept.json) provides a broad grade check. The 64 ground-class last returns projected inside the footprint differ from the modelled walk by a median absolute 67 mm. This comparison includes the area under the steps and does not imply precision of individual treads.

From the project root run the survey reconstruction and the packed check against the local Junction release reference.

~~~sh
.cache/alignment/tools/bin/python -IB scripts/field/hearth/measure-hearth.py
.cache/alignment/tools/bin/python -IB scripts/field/hearth/check-2428.py Unity/Assets/Resources
~~~

The second check reads actual path and bed faces, confirms unchanged driveway surfaces and four relocated shrub records, tests their full card envelopes and bounds the yard mask changes. Native movement, camera visibility and foot contact require separate player tests.
