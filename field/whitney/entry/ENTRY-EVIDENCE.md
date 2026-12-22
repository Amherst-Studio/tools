# Harvard Avenue entries and roof measurements

**These are geometry references for two buildings.** Run the read-only checks from the project root. The first two commands reproduce historical evidence. The third reads the current game terrain and may differ after regrading. The final command prints possible roof protrusions as u, v, height and residual above the hip.

```sh
d=scripts/field/whitney/entry
.cache/alignment/tools/bin/python -IB "$d/footprints.py" | cmp "$d/footprints.json" -
.cache/roof-scan/venv/bin/python -IB "$d/roof-planes.py" | cmp "$d/roofs.json" -
node "$d/datum.mjs" | cmp "$d/datum.json" -
.cache/roof-scan/venv/bin/python -IB "$d/roof-planes.py" --protrusions
```

[Footprints](footprints.json) contains 11 original features projected to game metres east and south. For each local point (u,v) use the owner's frame and evaluate **origin + u × first axis + v × second axis**. Each [roof plane](roofs.json) has coefficients [a,b,c]. Height above its reference is a × u + b × v + c. Add the [game datum](datum.json) for that building. The 2009 and 2015 surveys can differ at roof overhangs. A fitted sample window is an interior measurement area rather than the plane's outline. Clip planes at the measured ridge intersections and actual building edges. Local ground changes by up to several decimetres around these properties. Fit the foundation and step contacts independently.

## Structure 10089

- Reference height 90.38 m in the laser data, paired to the west walk at (−0.50,0) and game y −4.6116 m in the initial capture. The main gable runs east–west with its ridge near v1.96 and a perpendicular north gable near u10.17. A low roof covers the western entry. There is no strong evidence for a chimney on the principal roof.
- Private walk 6313 meets the 1.294 m wide projection at u0. Within ±0.59 m laterally, measured rises at u0.20, 0.65, 0.98, 1.29 and 1.45 m are approximately 0.16, 0.31, 0.52, 0.59 and 0.81 m. This supports a short stair up to a raised landing. The 2009 feature uses a building outline rather than a separate stair at this entrance. The actual door, riser count, rails, posts and individual materials are inferred.
- Stair 14162 contacts walk 6315 on the east side of the small entry wing. Its depth is approximately 0.94 m and its width 1.96 m. Rear stair 14148 attaches at v7.74. The recorded northern hedge is FENCE 5209. No gate is established by the available records.
- The 8.02 m wide garage-size gable faces north at v−3.633, u17.35–25.37. Paved drive 2913 meets the eastern 7.23 m of that face. The ridge is roughly 4.15 m above the drive. Garage use is plausible. The laser samples do not identify the number or style of overhead doors.

## Structure 10114

- Reference height 91.8 m at the garage drive (16.3,−2.335), paired to game y −3.3011 m. Four hip planes converge near u6.54, v−6.75, h7.87. The L-shaped low roof spans the west and south sides at approximately 3.4–3.7 m. A lower gabled connector abuts walk 6360.
- A compact cluster of three returns near u8.9, v−6.45, h7.6–7.75 lies about 1.1 m above the east hip. A vent or chimney is possible. Material and shape remain uncertain. Northwest returns substantially above the roof appear consistent with tree canopy.
- The southern garage-size gable at v−3.835 spans u12.86–19.73. Drive 2928 meets about 6.28 m of this face. Ridge height is approximately 4.54 m. As at 2913, the roof and driveway prove the geometry, while the opening arrangement remains an interpretation.

## Sources and limits

[Amherst town landbase 2009](https://www.arcgis.com/home/item.html?id=8ac63f8b93674729b2c7c0a3bb53ac39) © Town of Amherst, University of Massachusetts Amherst and Infotech Enterprises Ltd., [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Coordinates transformed from Massachusetts Mainland EPSG 2249 into game and local frames. The local loader validates the source hash. [USGS 2015 lidar](https://usgs-lidar-public.s3.amazonaws.com/USGS_LPC_MA_ME_MA_QL1_UTM18_L1_2015_LAS_2018/ept.json) uses the 18 blocks pinned in [registration.json](../registration.json). The plane fit uses manually selected sample windows, initial slope estimates and progressively tighter residual limits down to 0.105 m. RMS residuals quantify internal fit only. The small west porch end caps have just nine retained samples each. [MassGIS spring 2025 imagery](https://www.mass.gov/info-details/massgis-data-2025-aerial-imagery) supports the separate garage roofs and paved approaches. The exact facade layouts remain unverified.
