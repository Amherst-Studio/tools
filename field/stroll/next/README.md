# Two houses on the eastern loop

**Correct 4591 first.** The main error is visible from the ordinary road approach (709, −1095) facing (723.7, −1126.1). The [earlier game capture](../../../../output/railbend-loop/green-northeast.png) shows a tan house with three matching dormers, a small garage on the left, an isolated portico and a white car. The three dormer tips are still present in the Eastbank mesh. The 2015 returns support a broad front gable on the garage, another over the left side of the main volume and a low canopy on the right. Correct the garage, gables and access path together. Choose finishes and small details separately.

The [project's original PS3 comparison](../../../../ARCHITECTURE.md) flags repeated house treatments and sparse yard detail. The console reference informs visual assessment only. It supplies no local measurements or art.

## 1 · North-east bend, 117164_906002

The [roof model and fit checks](roof/README.md) compare the original three dormers to a measured proposal.

- Anchor (723.7, −1126.1), datum −20.45. TOA09 STRUCTURES 4591 has 22 vertices excluding closure. The frame comes from the rear return, yaw 0.67206225185 radians, a +5.831° correction. Follow each measured side, including garage face 14→15 at 0.67204807696 radians and the short projection at indices 4–7. Keep its own angle, the 0.36 m jog by the entrance, both rear returns and rear stair 7741. Leave the separately authored garage and all other yards untouched.
- The two actual solid rows 4 and 5 in cell (5, −8) extend 49.607 m² beyond the record. Their overlap with DRIVEWAY 1090 is 10.709 m², including 35 ground returns and 9.419 m² with no packed asphalt. Register a concave contact to the exact outline. Use the town drive below the garage, preserving the road tie, parking guide, model 49, curb, street graph, public walks, mailbox and planting order. In site coordinates the 7.422 m paved edge runs from (−8.51441, 3.73947) to (−1.09241, 3.73945). Centering the current 4.93 m door on that edge shifts it 2.296 m. The opening width and exact center are design choices.
- PWALK 2454, centerline 6409, ends at (723.08548, −1117.98391) or local (4.57220, 6.73376). Aim the entry there, beyond the projecting gable axis. The current collision blocks the last 227 mm. Use the exact curve and risers according to grade. Geometry does not establish the entrance style. LIGHT 4700 at (720.73703, −1113.82506) has two laser hits at +2.21 and +2.29 m above datum near ground at +0.78. Check any independently rendered street objects before adding a low path light. Cherry.bytes has zero vertices within 380 mm.
- The previous procedural chimney at (u 7.529, v −1.774) reaches +12.166. The right gable projection instead has 15 returns above +10.8 near (u 11.4, v −3.1), median +11.32. Fit that projection and flashing to the measured location. The flue count is unknown. The 2025 aerial shows a dark area on the right front pitch, median luma 63 against 134.5 behind. Solar panels are plausible, but exact identification and layout would need more evidence.

| Proposed roof | Ridge coordinate | Peak above datum | Compared points | Packed median absolute error | Held-out fit median |
| --- | ---: | ---: | ---: | ---: | ---: |
| Main | v −0.8465 | 10.660 m | 327 | 195 mm | 65 mm |
| Garage | v −1.3062 | 8.377 m | 167 | 197 mm | 64 mm |
| Garage front cross gable | u −5.1083 | 7.849 m | 50 | 2,114 mm | 65 mm |
| Main front cross gable | u +2.5600 | 10.002 m | 34 | 1,666 mm | 31 mm |
| Main rear cross gable | u +4.2975 | 8.488 m | 27 | 1,198 mm | 39 mm |
| Front canopy | Single pitch | Variable | 39 | 1,449 mm | 40 mm |
| Rear extension | Single pitch | Variable | 25 | 1,701 mm | 15 mm |

The source corners constrain the perimeter. The fitted planes constrain slope and elevation. Compute hips and valleys from plane intersections within each evidenced patch. The boundaries of the sampling windows are **not** wall or valley locations. Inspect gaps near the end of the main cross gable and the left junction of the two roof volumes. The previous three dormer peaks at +10.607 exceed the highest laser samples within 83 cm by 2.577, 0.947 and 2.237 m, respectively. Do not move those generic dormers onto the fitted roof.

## 2 · East bend, 117181_905945

[Eastbank street-height capture](../../../../output/eastbank-release-extra/east-rise.png), eye at (714, −1066), facing (740, −1075). The blue house with the white SUV has a larger path obstruction. The main and garage roofs already match broadly. Its shutter, grading, solar and deck work should remain recognizable.

- Anchor (742.5, −1069.5), datum −19.22. Use eight corners of 4579 at yaw 1.53881174581, +0.598°. Preserve all breakpoints including the attachment to DECK 6015. The garage wall bearing is 1.53881994909. DRIVEWAY 1083 has a 6.034 m sill at v 3.692. Its midpoint lies 459 mm from the previous opening center. Keep model 47, existing guide and solar panels.
- Restore the **two distinct legs**. PWALK 2436 and 6412 end at (736.59793, −1064.66598). PWALK 2437 and 3999 end beside the garage at (738.72460, −1072.04698). The current solid rows 1–3 block 949 mm of 3999. The town wall leaves the path open. Keep a 1.112 m service opening between the corner and drive. The centerline comes close to one side. It does not prove an evenly centered door. Preserve 3998 and 7880, the island within the pavement and the return alongside RETWALL 1991.
- STRUCTURES 7731 is a recorded stair at the junction. Generic interpolation covers only 82.06% of its footprint. Restore that quadrilateral between both private paths with an independently measured grade transition. Nearby ground elevations suggest a modest rise. The number of treads is unknown. Preserve stair 7732 and check separate stair 7734, wall 1989 and flagpole 6908 before changing the rear. There is no basis for inventing an additional deck to connect these.

## Reproduce and accept

Run from the repository root with the existing alignment interpreter. The study reads the frozen Eastbank assets and local survey caches. No project or generated assets are written.

```sh
.cache/alignment/tools/bin/python -IB scripts/field/stroll/next/verify.py
.cache/alignment/tools/bin/python -IB scripts/field/stroll/next/study.py
```

The packet stores exact XZ and local UV references, solid rows, car poses, original geometry conflicts, measured plane coefficients, sampling windows, and imagery checksums. Local +v points toward the street. Transform (u,v) by the stated yaw about the retained anchor. Heights are relative to each datum. Point arrays are (u,v,height,class,last-return flag). Data are dated and multiple sources disagree. Keep proposed apertures and finishes labeled as interpretations.

The comparison casts vertical rays onto the existing packed triangles above the walls. Each result uses the highest surface hit. Fits use five deterministic withheld groups, robust one-axis fits and comparable interior laser returns with a packed surface. Some samples have no original surface and are counted separately. These errors compare local observed roof surfaces, not finished mesh accuracy or independently verified current construction.

Suggested release checks include preserving the previous house IDs and all unrelated geometry, registering contact corners within 2 mm, restoring each walkway centerline up to the wall within 5 mm, and testing a 0.24 m actor radius through both approaches. Verify garage openings and car footprints remain on the actual pavement. Test the first model from the road in both directions, on foot between drive and door, and through the near/far switch. Compare measured gable samples again on packed triangles. Target median vertical error below 0.15 m per confirmed facet group without missing coverage. Retain prior curb and yard checks. No new mesh, traffic, player, or performance test was run in this survey.

### Source records

[Amherst 2009 landbase](https://www.arcgis.com/home/item.html?id=8ac63f8b93674729b2c7c0a3bb53ac39), © Town of Amherst, University of Massachusetts Amherst and Infotech Enterprises Ltd., [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), projected and clipped through scripts/amherst_2009.py. [USGS 3DEP](https://www.usgs.gov/3d-elevation-program/) 2015 returns in the cached orchard extract. [MassGIS spring 2025 orthophotography](https://www.mass.gov/info-details/massgis-data-2025-aerial-imagery), local brightness only. No source photography or game imagery is included in the packet.
