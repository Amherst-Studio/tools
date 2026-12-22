# Whitney Street and Main Street utilities

The [2009 Amherst landbase](https://www.arcgis.com/home/item.html?id=8ac63f8b93674729b2c7c0a3bb53ac39) supplies the TOA09_INFRA positions and the two lamp classifications. © Town of Amherst, University of Massachusetts Amherst and Infotech Enterprises Ltd., [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The digital scenery uses a projection to metres east and south of the game origin, with timber bases set on the final game grade.

| Record | Centre in metres | Type | Distance from 2009 ROAD 5 |
| --- | --- | --- | --- |
| 14299 | 498.436, 1574.447 | Pole | 0.832 m |
| 14300 | 524.814, 1575.467 | Pole with light | 0.708 m |
| 14301 | 567.016, 1576.984 | Pole | 0.664 m |
| 14323 | 543.904, 1549.791 | Pole with light | 1.463 m |

Cell 3,10 owns these four supports. The western pair stand inside the paved margin of SWALK 5306 as recorded. The path continues north of the posts. Negative walk offsets in the survey indicate positions inside that polygon. Cell 3,11 retains Wayside 14315 and its original connection with 14314. The added geometry does not duplicate either one.

The [2015 USGS laser survey](https://usgs-lidar-public.s3.amazonaws.com/USGS_LPC_MA_ME_MA_QL1_UTM18_L1_2015_LAS_2018/ept.json) constrains heights. The reference consists of 18 LAZ blocks with checksums in [support-source.json](support-source.json). For each pole the script uses the median classified ground within 1.6 m and the median of a local upper cluster within 0.74 m horizontally. These are estimates. Crowns and hardware can bias returns, especially at 14323. Three samples on the street side of 14300 fit a possible light head about 1.84 m south and 7.85 m up. The other arm points across North Whitney by inference from the street direction. Both lenses use vertex colour with no light source.

Across Main's north verge, the script fits attachment offsets and midpoint sag to points close to each lower wire with iterative outlier rejection. The two fits use 51 and 94 points over spans 26.40 and 42.23 m. Vertical RMS residuals are 0.050 and 0.079 m. The common eye at 14300 averages the two adjacent estimates. The upper conductor count, sag, crossarms, timber and fittings follow the existing North Whitney asset kit. These details are illustrative. The 27 points above the crossing on a north–south alignment provide too little evidence for a single 79.9 m span to 14315. No speculative southern attachment is added. [Spring 2025 MassGIS imagery](https://www.mass.gov/info-details/massgis-data-2025-aerial-imagery) shows context and canopy, with insufficient clarity to establish all present-day fittings.

## Reproduction

Run from the repository root. The optional replay uses the cached town package from the standard alignment tools and the raw laser blocks listed in the manifest. Place the latter in the project's roof-scan EPT data directory or in `.cache/junction-poles/`. No network requests are made.

```sh
d=scripts/field/junction
.cache/roof-scan/venv/bin/python -IB "$d/support-evidence.py" | cmp - "$d/support-evidence.json"
node "$d/check-supports.mjs"
node "$d/check-supports.mjs" --packed
```

The geometry test checks ground contact, conductor clearance above the game heightfield, lamp placement, collision records, ownership and the retained Wayside span. Use `--baseline` for the original pack or `--packed` for the integrated pack. The latter checks both raw halves of the actual cell mesh, collision rows and road-mask pixels. For another pack, pass `--assets=path/to/Assets` and set `AMHERST_GRADE_INPUT` to its `StreamingAssets/Amherst/grading.bin`. If the alternate pack omits unmodified Resources, the Wayside check uses the project copy. Appearance in motion requires separate player review.
