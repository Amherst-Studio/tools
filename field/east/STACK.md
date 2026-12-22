# Why 4571 has a continuous roof

Ridgewalk drew a two-flue brick stack on the neighboring house 4571, using the generic rule in its frozen scripts/hillside.mjs. Site 86 qualified by remainder, and the resulting stack was placed 21.5% along the long wall and 65 cm behind the modeled ridge. Its 60 triangles in Ridgewalk's Cherry.bytes reach +10.336 m over the house datum, centered at (712.424391, −1016.630451).

We compared the actual cap and shaft bounds to the project’s USGS 3DEP 2015 laser returns. The counts below are nested. Height uses the house datum and error is signed vertical distance to the refitted main roof.

| Sample area | Returns | Height range (m) | Error range (mm) |
| --- | ---: | ---: | ---: |
| Prior shaft, 737 × 790 mm | 3 | 8.27–8.65 | −114 to +63 |
| Prior cap, 994 × 1,040 mm | 4 | 8.18–8.65 | −114 to +63 |
| Cap extended 0.5 m on all sides | 17 | 7.95–8.65 | −117 to +88 |

Across an inset rectangle on the main volume, 776 samples peak at +8.700 m. The largest excess above the fitted surface is 114 mm. The prior cap, at +10.110 m, would rise at least 1.46 m above the four returns through its footprint. The [spring 2025 MassGIS imagery](https://www.mass.gov/info-details/massgis-data-2025-aerial-imagery) at level 19, tile 156548/193839 near pixel (250,241), does not clearly resolve a paired flue. Small vents, later roof changes and survey registration uncertainty remain possible.

The eastern house therefore uses a continuous roof at every draw distance. This decision applies to the prior generated stack on 4571 only. Building 4592 has separate evidence and remains unchanged.

Run the check from the repository root with the original Ridgewalk source snapshot and orchard.npy cache. The optional resources path also checks that the replacement roof spans the old cap and reaches the main ridge.

```sh
.cache/alignment/tools/bin/python -IB scripts/field/east/check-stack.py Unity/Assets/Resources
```
