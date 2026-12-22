# Wildwood Elementary · table at station 33+64

**The 2015 ground points support a raised crossing.** The June 1, 2011 design calls for a 76.2 mm rise. This is a credible game target. The precise height after any later repaving remains unknown.

## Evidence

- [MassDOT project 606229, sheet 9](https://www.amherstma.gov/DocumentCenter/View/4985#page=9) shows the grading stations and [sheet 12](https://www.amherstma.gov/DocumentCenter/View/4985#page=12) pairs a crossing with speed-table approach markings. [Sheet 16, sections A–A and B–B](https://www.amherstma.gov/DocumentCenter/View/4985#page=16) gives a 3 in rise, 10 ft flat section, 6 ft ramps either end and no revealed curb at the wheelchair openings. These are relative to the sloping road. [Sheet 18, rows 7–8](https://www.amherstma.gov/DocumentCenter/View/4985#page=18) places the portals 13 ft left and 15 ft right of the driveway station line. That line is 0.3048 m east of the painted span’s midpoint. The schedule gives 6.5 ft and 6.9 ft sidewalk transitions. Use the drawing to infer proportions, with no claim of current regulatory compliance.
- [USGS 2015 laser cloud](https://usgs-lidar-public.s3.amazonaws.com/USGS_LPC_MA_ME_MA_QL1_UTM18_L1_2015_LAS_2018/ept.json), ten locally cached LAZ blocks, independently checked against the prior hash ledger. [Ground results](results.json) use non-withheld class 2 returns. In a strip 7.5 m wide, 250 points 4–9 m before and after the 2025 crossing center give a background slope of −1.735% south. The 78 returns within ±1.5 m of the center have a median +75.8 mm residual, with the middle half between +59.0 and +91.0 mm. Separate laser sources 227, 228 and 229 each give positive medians.
- [Profile sensitivity](profile.py) allows a local displacement between the 2015 cloud and 2025 aerial. Using the plan's trapezoid, 16 combinations of background and sample window put the laser feature 0.825–0.900 m south of the painted center. The freely fitted rises are 85–96 mm. Treat these as a sensitivity range. The frame offset could reflect survey registration, construction or repainting. Do not move the 2025 bars to match old laser coordinates.
- [Intensity and holdouts](shifts.json) classify 41 of 45 returns in the central band consistently with seven bright bars using a −0.20 m along-crossing optical shift in lidar and +0.85 m longitudinal shift. Approximate laser-to-image adjustment is +0.261 east and −0.833 south. Holding each laser source out of the background fit in turn, median height errors fall from 21.5/29.5/41.1 mm without a table to 15.3/14.5/17.6 mm at +76.2 mm. This holds profile location fixed and is a check on elevation fit only. The comparison uses a 3.048 m crown with 1.8288 m approaches.
- [MassGIS spring 2025](https://www.mass.gov/info-details/massgis-data-2025-aerial-imagery) shows the bars and apron tones. [Toni Cunningham's photo published June 3, 2022](https://www.amherstindy.org/2022/06/03/opinion-choosing-the-site-for-our-new-elementary-school/) shows a cropped crossing panel, arrow, post and driveway, with no measurable side profile. No clearer public street-level profile of this specific table was verified. References were viewed for context only. The [town resident request](https://www.amherstma.gov/DocumentCenter/View/76813/JCPC-Resident-Capital-Request-FY2026#page=1) referring to Wildwood addresses the cemetery on Strong Street.
- [Amherst 2009 landbase](https://www.arcgis.com/home/item.html?id=8ac63f8b93674729b2c7c0a3bb53ac39) © Town of Amherst, University of Massachusetts Amherst and Infotech Enterprises Ltd., [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), reprojected to local east and south. ROAD 5 predates the crossing reconstruction. The earlier east curb flared to x≈51.6 at z=308. Its 2025 replacement is around x45.3 at the ramp. Preserve the eastern parking connection farther north. [OSM 9058435](https://www.openstreetmap.org/way/9058435) © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0, supplies route connectivity. No imagery, plan art or official symbols were copied.

## Route and ramp tie

The local origin for the crossing is (41.040823, 307.58743) east, south. The unit vector toward the school along the bars is (0.9973461, 0.0728063). Coordinates below describe a game reconstruction in metres. Allow at least 0.4–0.7 m uncertainty at clear edges and more at flares, painted surfaces and canopy.

| South | West edge | East edge | Interpretation |
|---|---:|---:|---|
| 285.6 | 38.9 | ≈49.5 | Keep joint with 809 and 2277. The eastern flare starts earlier than this station. |
| 292.4 | 38.2 | opens east | Background 30 ft roadway centered near x42.65. Treat the 2277 apron separately. |
| 300 | 37.4 | opens east | Front loop throat. |
| 305 | 36.6 | ≈48.1 | Southern return into school path. |
| 307.59 | 36.78 | 45.30 | Seven-bar span fitted between the lighter pads. Use centered pavement width 8.5344 m. The station axis lies at (41.345, 307.610). |
| 310 | 36.4 | 45.3 | Near south end of speed table. |
| 314 | 36.0 | 45.0 | Southward tangent. |
| 320 | 35.6 | 44.7 | Approximate center 40.15. |
| 322.9 | 35.8 | 45.0 | Near the start of the bend. Approximately 9.14 m wide, suggested center x40.2. |
| 326 | 37.1 | 46.5 | Both sides curve east. |

The edge classifier in align.py uses five sample bands and reflectance cutoffs. Its output in shifts.json includes noisy candidate boundaries. Each tuple is x, median count and median misclassified count. Ignore bright islands, especially the east side at z284–294, and the crossing row where bright concrete and paint dominate. Use the registered rail span at the table.

**In-game grade.** The earlier Field grade at the center was 5.7265 m, only 2.6 mm above a chord through ±5 m. The first isolated grade trial gives 5.8025 m, +78.6 mm relative to the chord. At 45 mm beyond the painted limits the trial gives 5.8188 m west and 5.7539 m east. Use the active collision surface for paint, ramp edges, post collars and wheel contacts. Do not add the table twice. Aim for a continuous walking line into both ramps. The trial's +12 mm walk surface bias is a game tolerance. A 3 m terrain grid approximates the intended straight slopes. Confirm the actual wheel path in motion.

**Posts.** The sheet’s local transfer gives approximate west (36.05, 305.47) and east (46.01, 309.73), consistent with the order of shadow offsets. For the proposed centered 808 profile, test west (36.29, 305.43) and east (46.05, 309.92). These leave 0.65 and 0.82 m from the nominal pavement edges for the upright. The old west post at (36.87, 305.36) would have only 0.08 m, less than the collar radius. The original x43 roadway would place the new east pole within a lane. Recheck both walk and road masks, vehicle envelopes and sign datum after any alignment change. Face the west plate toward Strong Street along (+0.1054, −0.9944) and the east plate toward the bend along (−0.0548, +0.9985). Both plaques point down left from the approaching driver's perspective.

## Reproduction

From the project root, the first command only refreshes this study's cached ground subsets and does not download anything. The remaining commands read the study and selected game terrain.

```sh
p=.cache/alignment/tools/bin/python
d=scripts/field/crossing/evidence
mkdir -p .cache/ramp-run
.cache/roof-scan/venv/bin/python -B "$d/fetch.py"
"$p" -B "$d/profile.py" | cmp "$d/results.json" -
"$p" -B "$d/align.py" | cmp "$d/shifts.json" -
"$p" -B "$d/bend-observations.py" | cmp "$d/bend-observations.json" -
```
