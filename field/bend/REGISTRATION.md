# Registering the 4591 study on Cherry Lane

The study is separate from the signed Bend player. The in-memory door, driveway, path, seed and grade checks do not establish a native walking pass. Run the study from the project root with the project's Node 22. The seam study compares the original 1090 lot with the proposed one using the current driveway guide, Float32 packing, terrain split and horizon sampler. Each test starts with a fresh garden random stream.

```sh
for check in entry grain hedge
do
  node scripts/field/bend/study.mjs "$check" || exit 1
done
node scripts/field/bend/study-seam.mjs
```

## What the records support

Town wall and pavement outlines set the two entrances. The garage opening follows the center of the measured paved edge and retains the earlier 4.93 m opening width as a design choice. The front door follows centerline 6409. The single step dimensions, timber door, glazing, paint, hardware and four wall sconces are interpretations.

Town LIGHT 4700 is a separate post at (720.73703, −1113.82506). The two returns at +2.21 and +2.29 m relative to datum are near a +.78 m ground return. The proposed 1.50 m post uses that relative height on the existing game grade of +.584 m. Its top is therefore about .21 m below the highest return. The bronze lantern silhouette is inferred. No grass, road or terrain adjustment is implied.

## The new asphalt seam

Both surfaces cross x=720 between terrain owners (4,−8) and (5,−8). The 2009 garage sill brings the asphalt into (5,−8) by 0.517 m. Trimming it at the cell boundary would discard the right corner. The earlier 2454 closure alone would leave the nose of the driveway exposed when only one cell has full terrain. The measured mixed-resolution change there reaches 1.037 m.

The table gives projected active face counts after splitting the proposed meshes at the applicable terrain edges. The full bucket includes the other unchanged lots. Verify these counts again against a fresh packed world.

| Material | Horizon bucket | Previous 4591 | Proposed 4591 | Previous full bucket | Projected full bucket |
| --- | --- | ---: | ---: | ---: | ---: |
| 1090 asphalt −2 | 9,−16 | 217 | 215 | 388 | 386 |
| 1090 asphalt −2 | 10,−16 | 0 | 2 | 0 | 2 |
| 2454 concrete −17 | 9,−16 | 22 | 21 | 132 | 131 |
| 2454 concrete −17 | 10,−16 | 24 | 25 | 24 | 25 |
| 2454 side faces | 9,−16 | 42 | 32 | 294 | 284 |
| 2454 side faces | 10,−16 | 58 | 60 | 58 | 60 |

The input lengths stay at 217, 46 and 52 triangles. The new building, stairs, garden and lighting will alter the first indices. Recompute all offsets from the final packet.

At x=720 the paired Float32 edges, including the signed material and UV data, match exactly between owners. Values in metres rounded here.

| Surface | World south | Active Y | Closure bottom Y |
| --- | ---: | ---: | ---: |
| 1090 | −1124.265259 | −19.812771 | −21.016579 |
| 1090 | −1123.330688 | −19.734886 | −20.958168 |
| 2454 | −1117.311157 | −19.731222 | −20.581947 |
| 2454 | −1116.000000 | −19.764000 | −20.500000 |
| 2454 | −1115.500488 | −19.784815 | −20.520813 |

## Next release integration

1. Wire the new shell, sash and approach in the 4591 branch before frontYard. Retain the existing guide and use frontage4591 for the yard. Apply the separate grain and hedge patches. The prior first two hedge candidates are intentionally filtered by the existing Cherry exclusion pass. The six retained hedge centers are at least 1.249 m from asphalt and .621 m from the path. Preserve the signed front-yard controls for the two earlier houses. Regenerate the measured lot with lot.py from the Eastbank source snapshot.
2. Register the four surveyed solids for 4591. Omit the previous 7741 deck proxy and rail boxes when registering the new rear steps. Extract drive, path and top contacts from the dedicated Cherry packet before render indices transfer. Slots 8 and 22 include −2 and −30 as well as −17. Keep the front cap at +.88 over the −20.45 datum. At u=4.57220 the physical nose is v=7.453795, .15344 m above the walk. Keep any toe easing centered on that nose and preserve the flat standing area. Use the exact wall polygon and the separate rails and 4700 post for body and camera tests.
3. Produce a versioned successor to the signed private-streetside survey. Rebuild packet ranges, checksums, cheeks, leaf transfers and swatch exclusions after packing. Preserve the historical baseline and verify every unrelated run. The new 1090 and 2454 surfaces cross both half-cell buckets above. Avoid selecting the −30 caps in the −2 span. Recheck 1083's independent transfer in SXR1 and the prior curb and stone offsets.
4. For a new BFR version, split the signed x=720 edge sets by material. Require matching opposite edges in the two cells. The driveway has one segment and the path has two. Keep 14 distinct material/bucket entries, with asphalt allowed in buckets 0, 1, 2 and 4 only. In the reader, give each tag its own five-bit range to avoid a collision between asphalt bucket 4 and the existing path mask. Reject missing, duplicate or trailing entries and preserve all nine drapes. If the current list capacities remain exact, allow one more active part and twelve more meshes including both new end caps.
5. Close the driveway with two triangles per direction, opposite winding, assigned to layer 8. Keep four triangles per direction for the path at layer 22. Preserve each top vertex's signed UV. Turn U downward by the vertical depth divided by 4.93 for 1090 or 3.4 for 2454, and keep V unchanged. Place each lower vertex .16 m below the lowest applicable horizon surface. In DrawStroll select the same side as the existing 2454 end only for mixed masks 2 and 4, with bounds culling. Keep the 1083 ends independent. These are vertical render faces only.
6. Re-run the binary, horizon, mapping, leaf and standalone checks on the actual new bytes. Inspect both edges in full, mixed and distant states from both directions, including fast reversal while streaming. Confirm walking via 6409 from the drive to the front step and back, then test the separate rear staircase and the lamp collision. Compare the parked vehicle, curb, public path and neighbouring garden controls to the signed reference.
