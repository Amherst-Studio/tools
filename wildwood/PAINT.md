# Wildwood entrance markings

[The campus mesh](paint.mjs) follows the [registered survey](../../src/wildwood-parking.json). Its white markings cover the two legs of the entrance crossing, three hatched pockets and the lot dividers. Keep the separate western service lot, its arrows and the Strong Street crossings.

## Evidence and limits

The [2009 basemap](https://www.arcgis.com/home/item.html?id=8ac63f8b93674729b2c7c0a3bb53ac39) is © Town of Amherst, University of Massachusetts Amherst and Infotech Enterprises Ltd., [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). We reprojected and clipped its linework. Apply the local shift (+0.7124, −0.5714) m once, before rotating to world space. The [calibration observations](measurements.json) use [MassGIS spring 2025 photography](https://www.mass.gov/info-details/massgis-data-2025-aerial-imagery). No aerial pixels are included.

- The northern rails follow PAVE_MARK 19602 and 19854. Traveling toward the flagpole, their midpoint axis turns from 131.73° to 165.56° clockwise from map north. The southern approach to the school follows 19635, 19636 and 26148–26151 at 141.18°. The intervening path is SWALK 7386. Its two ends span 3.10 and 3.15 m.
- Photo contrast along the rails supports ten diagonal bars on the northern leg and nine on the southern leg. The last two are partly shaded. Hatches 21121, 21122 and 19637 retain their boundaries with estimated slash spacing. The curved row uses only visible lengths of 19589–19600. We omitted faint 19588 and ambiguous 19601. The interrupted edge follows 21119/21120. Sign messages and the meaning of five older pavement symbols remain unverified.
- The game uses 107 mm dividers, 147 mm rails, 279 mm bars and a 23 mm rendering offset above the terrain. These are modeling choices consistent with the other campus meshes. The checks measure the generated geometry. They do not certify physical width, legal requirements or the current school layout.

## Run the checks

From the repository root with project Node dependencies installed, run the first two commands for an isolated check. Add `--sources` to the calibration command to compare against the cached town archive and seven aerial tiles. The final command checks the actual packed campus mesh and road layer after integration.

```sh
.cache/alignment/tools/bin/python -B scripts/wildwood/calibrate.py
.cache/alignment/tools/bin/python -B scripts/wildwood/check-paint.py --isolated
.cache/alignment/tools/bin/python -B scripts/wildwood/check-paint.py
```

To test a staged road pair with the isolated geometry, append `--road-assets PATH_TO_UNITY_ASSETS`. The checker rejects the 42 generic triangles that previously doubled up the two campus crossings. It verifies the fitted bearings, strip widths, 49 straight and 12 curved dividers, hatch coverage, gaps to both parts of the median, and terrain clearance at vertices, edge midpoints and face centers. Review the curb cut, shadows and distant transitions in the actual player separately.
