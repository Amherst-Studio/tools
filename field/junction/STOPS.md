# Whitney Street approaches at Main Street

The game keeps two incoming stops. Drivers entering from North Whitney face south. Drivers entering from South Whitney face north. The prior rules also stopped traffic leaving Main in both directions. The two mapped nodes and the road graph stay intact. These stops add no traffic control on Main Street. The separate crossing and corridor changes have their own sources.

## What the sources show

Coordinates are east and south in game metres. Rounded digits let us reproduce game geometry. They do not establish centimetre accuracy in the field.

| Observation | North Whitney | South Whitney |
| --- | --- | --- |
| [© OpenStreetMap contributors, ODbL](https://www.openstreetmap.org/copyright), minor stops | [Node 6300399611](https://www.openstreetmap.org/node/6300399611) on [way 9057442](https://www.openstreetmap.org/way/9057442) | [Node 6300399612](https://www.openstreetmap.org/node/6300399612) on [way 9058834](https://www.openstreetmap.org/way/9058834) |
| [Town 2009 landbase](https://www.arcgis.com/home/item.html?id=8ac63f8b93674729b2c7c0a3bb53ac39) | TOA09_INFRA traffic sign 14349 at (533.170, 1570.347) | No nearby traffic sign in this layer |
| [USGS 2015 QL1](https://usgs-lidar-public.s3.amazonaws.com/USGS_LPC_MA_ME_MA_QL1_UTM18_L1_2015_LAS_2018/ept.json) | Six returns 2.26–3.16 m above local ground, mean position (533.234, 1570.416) | Six returns 1.97–2.54 m above local ground, mean position (538.432, 1591.092) |
| [MassGIS, Commonwealth of Massachusetts, 2025 imagery](https://www.mass.gov/info-details/massgis-data-2025-aerial-imagery) | Bright stripe, 16 sampled columns centered at (535.748, 1569.748), slope 0.0672 | Partial bright stripe under canopy, 11 sampled columns centered at (534.894, 1589.637), slope 0.0758 |
| Modeled stripe center | (535.813, 1569.748) | (536.106, 1590.940) |
| Modeled support | Town point | Estimated (538.420, 1591.160) |
| Support clearance from nearest 2009 sidewalk | 0.369 m | 1.933 m |
| Gap between stop paint and modeled crossing | 3.502 m | 1.315 m |

Neither stop node specifies a direction. The side of Main, paired signs and stripes are evidence for the approach selection. Laser returns alone cannot identify the legend on a sign. A separate street-name post could not be verified. The game retains its Main Street and North Whitney Street blades and their bearings. The former anchor (530.0045, 1574.32) was inside SWALK 5306. The replacement (529.5, 1571.65) is an inferred position on the same corner, 0.844 m clear of that walk.

## Fit and limits

The aerial pixel spacing is about 0.22 m. The independent stripe check reads two original JPEGs directly, fits the per-column brightness centers and reports their slopes. It excludes columns with insufficient contrast. The southern run has lower confidence due to canopy and registration. We move its station south by 1.303 m to reflect the approximately 1.2 m offset at the neighboring crossing and provide a clear gap. The north run keeps its original station. These offsets apply only to this intersection.

Both stripes use an estimated 2.32 m span and 0.4572 m thickness. This is an 18-inch game reconstruction, within the [FHWA range for stop lines, section 3B.19](https://mutcd.fhwa.dot.gov/pdfs/11th_Edition/part3.pdf#page=37). This comparison cannot certify the real installation. The line centers and trigger planes meet at WorldData.RightLane, 1.408176 m from the road axis. The southern playable lane lies farther east than the historic edge. Its stripe extends 0.245 m² outside the 2009 polygon while all corners lie at least 0.58 m inside the 6.4008 m game road. The additive pavement treatment keeps the drive surface intact.

## Verification

Run from the repository root. The first command checks the source against the node IDs, active profile and terrain. Run the next two after packing. The regional check covers the actual stop planes, signs, selection on six directions, grade and split paint faces in cells (3,10) and (3,11). It also rejects retained mirrored paint. The town scanner checks for extra strokes and overlaps. Neither replaces a native drive.

```sh
node scripts/field/junction/check-stops.mjs --source
node scripts/field/junction/check-stops.mjs --packed
node scripts/field/strong/town/scan.mjs --strong --whitney --junction --summary
```

Independent source checks use the local public layer package and cached LAS and imagery tiles. The game does not need those files. No new source downloads are performed.

```sh
node scripts/field/junction/stop-ortho.mjs
PYTHONDONTWRITEBYTECODE=1 .cache/roof-scan/venv/bin/python scripts/field/junction/stop-supports.py
PYTHONDONTWRITEBYTECODE=1 .cache/alignment/tools/bin/python scripts/field/junction/stop-clearance.py
```
