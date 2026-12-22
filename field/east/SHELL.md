# Cherry Lane, town building 4571

The property uses state building record 117144_905893 for identity. Its anchor stays at (705.4, −1016.6), 43.4 m east of the 175 anchor. This identifies a neighboring **building**. No street number or occupant identification is inferred.

## Plan and elevations

[Amherst 2009 landbase](https://www.arcgis.com/home/item.html?id=8ac63f8b93674729b2c7c0a3bb53ac39) © Town of Amherst, University of Massachusetts Amherst and Infotech Enterprises Ltd., [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The town coordinates are projected through scripts/amherst_2009.py. Changes include the local house frame, mesh tessellation, rear and front fixtures, and preserving the old street end of the driveway.

- The nine corners of STRUCTURES 4571 determine the solid and orientation of 2.967129565121529 radians. Two lower-dimensional projections in the existing house format summarize the two roof volumes. The 47 mm difference between the front and rear garage junctions is retained on the principal end wall and underlying collision ring. The upper trim follows the predominant bearing, with deviations of less than 1 mm on nearly parallel walls.
- SWALK 2427 and centerline 4285 determine the front door axis. The model extends the edge of the walkway 42 mm into driveway 1078 to prevent an open seam. The garage end of that drive returns to the town shape inside a local rectangle from (1,0) to (11,6.2) m. Its remaining footprint, the original street connection, car guide and grain are retained. The registered sidewalk and drive rise 36 and 26 mm above the game terrain, respectively.
- The four roof planes come from the cached 2015 USGS 3DEP class 1 last returns above +2.5 m. The robust fits exclude one 50 cm band in every five. On those unused bands, median vertical residual goes from 149 to 46 mm for the main roof (124 points) and 88 to 36 mm over the garage (55 points). Both ridges follow the predominant wall bearing. These errors describe fit to the sample, with no guarantee of current survey accuracy.
- The [MassGIS spring 2025 orthophotography](https://www.mass.gov/info-details/massgis-data-2025-aerial-imagery) context in the preceding Ridgeline study supports the two roof masses. The game interprets openings, portico, stair count and height, overhang, finishes and planting. The inherited imagery field in loop-roofs describes the original state index. No photographs are included in the asset.

## Reproduce

Run from the repository root with the frozen Ridgewalk source version and existing TOA09 and USGS caches. The survey prints the packet without writing files. The checker compares it to record.json, exercises the geometry in memory and optionally compares the packed Cherry geometry to the regenerated shell, driveway and walk.

```sh
.cache/alignment/tools/bin/python -IB scripts/field/east/survey.py
.cache/alignment/tools/bin/python -IB scripts/field/east/check4571.py Unity/Assets/Resources
```

The check covers both bearings and heights of the roof surfaces, a collision ring with two porch rail solids, all 30 cutouts, four tread caps, apron contact at the full garage sill, walking width and surveyed axes. The game must still be checked in motion for light, camera and movement behavior.
