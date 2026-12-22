# Low planting at 175 Cherry Lane

Use **(670.94, −1024.56)** in game metres east and south. Local game ground is −13.5451 m. Allow a soft oval shrub no wider than 1.60 m, rising about 1.15 m from the slope. The data support a planting position. Its species is unknown. The upper sample mean and the proposal differ by 0.23 m to preserve a clear margin around the paint, paths and driveway.

The [USGS 2015 lidar](https://usgs-lidar-public.s3.amazonaws.com/USGS_LPC_MA_ME_MA_QL1_UTM18_L1_2015_LAS_2018/ept.json) records 17 unclassified last returns within a 1.60 m search radius of (671.06, −1024.34), after filtering heights to 0.31–3 m above the coarse survey. Refitting the local grade with 98 classified ground returns within 3 m gives a ground RMS residual of 0.077 m. Above that slope, ten points exceed 0.75 m. They average (671.074, −1024.373). The 94th percentile over the 17 points is 1.148 m.

The [2025 MassGIS spring image](https://www.mass.gov/info-details/massgis-data-2025-aerial-imagery) independently shows a small oval feature west of the driveway, lighter on its southern edge. The proposed position projects to image column 61.56 and row 204.69 in [tile 156548,193839](https://tiles.arcgis.com/tiles/hGdibHYSPO59RG1h/arcgis/rest/services/Massachusetts_Aerial_Imagery_2025/MapServer/tile/19/193839/156548). A central patch has mean weighted brightness 88.55, against 140.63 for adjacent turf and 150.82 for the drive. Shadow, image registration and ten years of growth limit positional precision. Colour, species, exact shape and current condition remain uncertain.

The [2009 Amherst landbase](https://www.arcgis.com/home/item.html?id=8ac63f8b93674729b2c7c0a3bb53ac39) places the proposal 1.477 m from DRIVEWAY 1077 and 1.388 m from PWALK 2428. It has no tree or hedge marker at this point. © Town of Amherst, University of Massachusetts Amherst and Infotech Enterprises Ltd., [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Local metric coordinates were transformed from EPSG 2249 by the project loader.

The frozen Junction release Cherry.bytes mesh has **1.146 m** horizontal clearance to its nearest projected face, 1.242 m to the walk, 1.467 m to the drive and 5.951 m to the roof. A 0.80 m envelope leaves 0.346 m beyond the nearest static face. The closest pre-change LoopPlants planting origin is 2.947 m away. The Hearth approach revision moves four neighboring bushes, so clearance to the original placements alone is insufficient. The packed check below compares the new geometry to the nearest updated brush using all card vertices, including transparent corners.

## Replay

From the project root, with the alignment Python environment and existing Node dependencies, run the first line for the original evidence. The second line also checks the final geometry after baking.

```sh
.cache/alignment/tools/bin/python -IB scripts/field/hearth/check-oval.py
.cache/alignment/tools/bin/python -IB scripts/field/hearth/check-oval.py --assets Unity/Assets
```

The [numeric packet](oval-evidence.json) records measurements and source hashes. It uses the pre-existing orchard crop produced by `scripts/roof-points.py`, the coarse survey, the 2009 landbase package, the cached 2025 tile, and the frozen `.source-versions/junction-release-01` project. Unity paths in the packet are relative to this frozen root. Use `--before path/to/equivalent/project` to supply an identical snapshot elsewhere. The script reads local files only. No raw imagery is included in the game.

`--garden scripts/field/hearth/garden.mjs` checks just the source mesh after the survey replay. `--assets` checks the same geometry, verifies every position and colour in the HRT1 plant section, checks the current Cherry and Hearth wood clearances and compares the orchard and crown arrays with their original order. Each of the model’s 31 stem bases must sit 50–100 mm below the local game grade. This is an art check. The surveys cannot count stems. It does not establish the species, that the planting is still present, or the appearance of any particular frame in Unity.
