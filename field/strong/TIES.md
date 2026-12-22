# Strong Street and Wildwood Driveway · construction and pole evidence

Run from the repository root after placing these files beside [evidence.json](evidence.json). Both checks read local archives in memory. They do not alter the game or check a build.

```sh
d=scripts/field/strong
.cache/alignment/tools/bin/python -IB "$d/design-ties.py" | cmp "$d/stations.json" -
.cache/roof-scan/venv/bin/python -IB "$d/pole-evidence.py" | cmp "$d/pole-evidence.json" -
```

## Historic alignment

[MassDOT 606229, sheet 8](https://www.amherstma.gov/DocumentCenter/View/4985#page=8) supplies the Strong Street station table. [Sheet 9](https://www.amherstma.gov/DocumentCenter/View/4985#page=9) supplies the driveway and curb tables. [Design coordinates](stations.json) list station in feet followed by game metres east and south. Using Massachusetts Mainland EPSG 2249, Strong 26+83.27 gives (46.794,198.553) and Wildwood 30+00 gives (46.822,198.543). The 30 mm agreement checks the calculation. Absolute differences against later imagery can exceed 1 m.

- The C3 east return has radius 20 ft (6.096 m). The C4 west return has radius 40 ft (12.192 m). C2 on the far side of Strong uses 225 ft. Its tabulated endpoints and radius give 46.57 ft of arc against 46.1 ft in the plan. The calculation honors the endpoints.
- [Sheet 6](https://www.amherstma.gov/DocumentCenter/View/4985#page=6) shows granite type VB curbs meeting bituminous curb, with a 7 ft asphalt walk on the west driveway. [Sheet 18](https://www.amherstma.gov/DocumentCenter/View/4985#page=18) gives a 6 ft opening and 6 in curb transition height at ramp 5 near (39.76,208.45). Ramp 6 near (56.42,201.19) has a 5 ft opening and 2 in transition height. Both meet the road flush with detectable warning panels.
- [Sheet 12](https://www.amherstma.gov/DocumentCenter/View/4985#page=12) continues the north white line opposite the driveway. The paired yellow lines and southern white stripe break at the opening. Approximate design gap bounds are x40–53 and x38–58 respectively. The [2025 aerial](https://www.mass.gov/info-details/massgis-data-2025-aerial-imagery) shows substantial wear or weak contrast, especially yellow in the curve. Current limits remain uncertain.

## Supports and spans

[2009 town landbase](https://www.arcgis.com/home/item.html?id=8ac63f8b93674729b2c7c0a3bb53ac39) © Town of Amherst, University of Massachusetts Amherst and Infotech Enterprises Ltd., [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Three INFRA coordinates transformed to game metres anchor [measurements](pole-evidence.json) from [2015 USGS lidar](https://usgs-lidar-public.s3.amazonaws.com/USGS_LPC_MA_ME_MA_QL1_UTM18_L1_2015_LAS_2018/ept.json).

- The estimated top clusters at INFRA 11677, 11672 and 11586 lie 10.23, 9.70 and 11.31 m above the local class 2 median. The west pole has a separate high canopy above 16 m. Only the middle pole is recorded with lighting. Three returns support a possible head 1.87 m toward (−0.095,−0.995) at +7.52 m. The finish, fixture and arm profile remain uncertain.
- The lower bundles lie within narrow horizontal spans of 50.37 and 27.74 m. Fit height as interpolation between attachments minus 4t(1−t) times sag. The 39 western and 12 eastern returns give 0.22 and 0.31 m RMS residuals respectively. The inferred middle attachment heights agree within 0.04 m. The sample does not resolve every wire or establish exact upper conductor heights. Use these estimates for scenery only.
