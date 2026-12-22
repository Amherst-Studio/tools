# Harvard Avenue and North Whitney Street

The [Amherst 2009 landbase](https://www.arcgis.com/home/item.html?id=8ac63f8b93674729b2c7c0a3bb53ac39) identifies two western crossing rails in TOA09_PAVE_MARK 17547 and 17548. Town geometry © Town of Amherst, University of Massachusetts Amherst and Infotech Enterprises Ltd., [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The game projects the painted edges into local metres and trims the tips to the curved ends of TOA09_SWALK 6424 and 6330. The packed geometry lies at least 83 mm inside ROAD 5. This is a rendering allowance. The records cannot establish current conditions to that precision.

## Reconstructed ladder

The [spring 2025 MassGIS orthophoto](https://www.mass.gov/info-details/massgis-data-2025-aerial-imagery), Commonwealth of Massachusetts, shows worn horizontal bars only on the west leg. Sampling parallel runs across the visible paint identifies four increasing peaks above neighbouring asphalt. The station coordinate runs south at x = 593.4, with a 0.127 m southward tilt per metre east. The four strongest adjacent peaks at 1049.09, 1050.32, 1051.63 and 1052.81 m give a mean pitch of 1.24 m. The first is much weaker than the last two. The image cannot establish an exact count, width or wear pattern.

[paint.mjs](paint.mjs) uses that pitch across the surveyed opening. Its nine 305 mm rungs and approximately 190 mm rails are an estimate. Anchoring to the surveyed path geometry places the last four rungs about a metre south of those image peaks. This is a local fit. The source image has about 0.22 m per pixel, and matching edges between dates has additional uncertainty. No eastern ladder is inferred. The two Harvard stop lines have independent evidence.

## Through markings

The [OpenStreetMap](https://www.openstreetmap.org/copyright) ways [9057674](https://www.openstreetmap.org/way/9057674), [9057943](https://www.openstreetmap.org/way/9057943) and [9057442](https://www.openstreetmap.org/way/9057442) form a continuous route from Strong Street via Red Gate Lane and North Whitney to Main Street. © OpenStreetMap contributors, ODbL. This 1,375 m route has no reliably identifiable continuous double yellow or white edge lines in unobstructed 2025 views. Trees and traffic obscure some stretches. The decision to omit generated longitudinal paint across the intervening gaps is an inference. Preserve individual stop lines, crossings and railroad warnings through their own generators.

The image check compares the maximum yellow response near the mapped centre with flanking pavement 1.5 m away. It also looks for narrow white runs brighter than both flanks 0.60 m away, scanning 1.8 to 3.7 m on each side. Samples at 0.25 m spacing overlap, so counts are descriptive. The luma filter 105–180 rejects deep shadows and bright objects but can admit some occluded points. Trees, survey registration, resurfacing, colour compression and shadows can mask paint. This check is supporting visual evidence only.

| Game road | Length | Retained samples | Median centre contrast | Median edge contrast |
| --- | ---: | ---: | ---: | ---: |
| 597 Red Gate Lane | 634.4 m | 1807 / 2537 | 1.60 | 6.02 and 8.57 |
| 716 North Whitney | 408.9 m | 1513 / 1635 | 1.17 | 5.70 and 8.93 |
| 473 North Whitney | 332.2 m | 1213 / 1328 | 1.25 | 6.94 and 10.10 |

In the same imagery a nearby marked section of Main Street scores 10.49 for centre colour and the northern white line along Strong Street scores 22.23 for edge contrast. The 20 m block checks include best-visible samples on Red Gate and both sides of Harvard and span the North Whitney rail crossing. The independently generated rail markings remain in the game.

## Repeatable checks

From the project root run `node scripts/field/whitney/check-ortho.mjs` with the locally cached, SHA-256 checked images in [tiles.json](tiles.json). A local folder of the original column-row.jpg files may be supplied as the first argument. The source is the [2025 Massachusetts imagery service](https://www.arcgis.com/home/item.html?id=a3bbd504c80746ac9aedc7b5ca4e0d00), level 19. No imagery is distributed with the game.

Run `node scripts/field/whitney/rail.mjs Unity/Assets` against the packed game and frozen Strong release. This checks the four road profiles, the exact 166-face ladder and both pages of the 168 existing rail-crossing faces for site 247855J. This does not establish current real-world legal controls.

### Shoulder strips

In the first trial, automatic white and yellow lines had been removed but the renderer still drew a pale 222 mm strip and a dark 315 mm strip on each shoulder. Across x589–610 and z1033–1068, 4.855 m² of the pale strip lay over the 2009 road polygon and 5.736 m² outside. The two bands would suggest parallel painted lines and a false pavement boundary. The same road filter therefore omits these procedural strips. This leaves the road ground, separately modeled curbs, actual sidewalk ends and painted traffic controls intact.
