# Cherry Lane public path and curb

## Two switches, measured on Porchlight

The [near driver view](../../../output/porchlight-release-home/driver.png) shows a dark asphalt walk, grass strip and jointed curb outside 175. Preserve these. Moving the diagnostic camera 20 cm across the [inside](../../../output/porchlight-release-paving/lane-paving-in-north.png) and [outside](../../../output/porchlight-release-paving/lane-paving-out-north.png) edge of cell residency changes the public path to a beige blur. The private drive survives. The [return](../../../output/porchlight-release-paving/lane-paving-return-north.png) restores the walk. At a separate [794.9 m](../../../output/porchlight-release-detail/east-loop-in-north.png) to [795.1 m](../../../output/porchlight-release-detail/east-loop-out-north.png) step from (674, −1075), the two stone edges at bottom center vanish. These are 1920 × 1080 offscreen Metal captures with narrow diagnostic lenses. They establish the mismatches. Visibility at normal driving FOV remains unmeasured.

Use scripts/field/porch/paving.csv and scripts/field/east/detail.csv. Compare unscaled PNGs at these top-left-origin, half-open pixel bounds. A changed pixel has max absolute channel delta >15. Means use that same per-pixel maximum, on a 0–255 scale.

| Pair and target | x range | y range | Median RGB inside → outside | Mean | Changed |
| --- | --- | --- | --- | ---: | ---: |
| Paving north, SWALK 2431 | 310–434 | 861–889 | 85 85 91 → 166 166 137 | 79.76 | 100% |
| Paving north, SWALK 2434 | 874–956 | 900–914 | 91 91 98 → 169 165 150 | 74.80 | 100% |
| Paving east, SWALK 2431 | 1260–1299 | 997–1053 | 93 94 102 → 159 162 143 | 68.04 | 100% |
| Paving north, drive 1077 control | 672–721 | 820–853 | 71 74 82 → 71 74 82 | 7.84 | 10.33% |
| Detail north, bright curb sample | 886–894 | 956–960 | 161.5 161.5 165 → 105 109 106 | 53.69 | 93.75% |

For each walk sample in new captures, I propose requiring a mean ≤15, a changed fraction ≤25% and blue ≥ red in both views. Check the east **out → in → out** and north **in → out → in** orders and both dry and wet playback. Retain the current house, walk, step and driveway checks. The curb sample is an alarm only. Reproject the actual stone strips after the terrain adjustment and compare their median against neighboring asphalt. Require a visible continuous jointed edge on both sides in the 795 m pair, inspect at driving height, and record frame intervals. A whole-frame diff hides the two thin strips.

## Where the path goes

* scripts/lane-walks.mjs frontages → bitumen emits −28 at +31 mm with UV ((.8x+.6z)/4.75, (−.6x+.8z)/4.75). scripts/hillside-verges.mjs puts each top in the cell of its first vertex. scripts/architecture.mjs packs the shoulder into StreamingAssets/Amherst/world.bin after metadata and the 288² RGBA field. WorldData.Read → Neighborhood.DecodeSurface uses fronts[30] and retains the walk triangles for WalkLift. The −32 landing fillers are separate. walks.bin carries masks.
* The loss of the live tile leaves Horizon.cs drawing DistantStreets.jpg. scripts/houseline-streets.mjs calls scripts/verges.mjs surveyStreets. Its tracks maps −28 to palette 0, [179,165,146]. Palette 3 is [76,77,84]. The JPEG's 32 texel centers at least 30 cm inside 2434 have median [170,167,132]. At 1.125 m per texel the walk spans about 1–2 texels. Color and width both matter.
* I replayed the survey tops in memory and matched packed Float32 XYZ and UV bytes. The first face numbers below are relative to each decompressed tile's geometry. Use the coordinates and bytes to validate ownership, never hard-code these offsets.

| Town walk | Cell | First face | Faces | Packed area m² |
| --- | --- | ---: | ---: | ---: |
| 2434 west of 1077 | 4,−8 | 7905 | 550 | 63.9363 |
| 2431 between 1077 and 1078 | 4,−8 | 9945 | 101 | 19.2565 |
| 2433 east of 1078 | 4,−8 | 11157 | 281 | 52.2537 |
| 2433 continuation | 5,−8 | 0 | 130 | 20.0495 |

## Recommended engineering sequence

1. First restore 2434 and 2431 with a small independent indexed render layer using the packed tops, keeping every surveyed endpoint and existing gap at both driveways. Emit only while the actual (4,−8) tile is retired and within FarCells. No new collision, street network, planting or walk mask. Use fronts[30] for rain and dry parity. Check the two plan areas within 0.001 m², vertex/centroid/mid-edge lift within 0.1 mm and UV drift below 0.0002. Check no duplicate faces, no slivers over the private drives and no bright halo.
2. Reuse the anisotropic diagonal clipping in scripts/field/junction/walk-lod.mjs with the 6/12/36 m spacings and −0.54 m terrain offset in Horizon.Mountains. Publish alongside actual ridge upload in Skyline.PublishRidgeLot. The paint dictionary does not contain either looping cell in RoadRules.json. JunctionApproach's paint-key condition would silently skip them. **Split 2434 at x=648** before choosing a grid. Its x extent is 642.183…675.060, so reusing eastGrid alone fails at a 12↔36 transition. 2431 fits eastGrid. For 2433 split along x=720 and keep the original owner even where triangles extend west from (5,−8) to x=719.0192. Test combinations of published grid and adjacent queued cells, including simultaneous retirement and reversal.
3. If the old beige shoulders remain, isolate a correction to the affected −28 triangles in the survey atlas. Use the signed baseline and coefficient-preserving JPEG block method in scripts/wildwood/ground-refresh.mjs. Do not globally remap −28 or overwrite the Wildwood baseline. Check untargeted decoded blocks, private apron ends, and warm-color spill. Keep atlas correction reversible separately from the renderer.
4. The curb has a different owner. scripts/cherry.mjs and curbstone.mjs emit 3,064 −14 stone faces in Cherry.bytes across packets 0,1,2,3,4,7,8,9 with 269,239,300,136,824,306,104,886 respectively. They use fronts[19] and disappear with Neighborhood.Stream's cherry.activeSelf at 795 m, independently of tile retirement. Preserve the 24 ft road, 312 mm width, 29–104 mm driveway transition, gutter UVs and original throat. A narrow first correction can draw only those stone strips on the published horizon **when cherry is inactive**, after checking seam height and occlusion. A complete solution should transfer the original −14 indices after SplitEast and SplitPorch to exclusive live/retired owners so there is no floating curb between retirement and 795 m. Preserve grates, non-stone faces and the existing address guards. Do not keep the entire cherry object active, which would reactivate other houses and change silhouette suppression.

Freeze the Porchlight sources, captures and signed player as controls. Retain world.bin, walks.bin, Cherry, LoopPackets, East, PorchDistance, Hearth, road controls and transforms byte-for-byte. Add only dedicated resources, narrowly scoped renderer hooks and verified checks. Compare disabled versus enabled sidecars against the same baseline before shipping. No proposed runtime or atlas changes were made in this study.
