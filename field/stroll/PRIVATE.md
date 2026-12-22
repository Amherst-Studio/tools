# Cherry Lane private aprons in Amherst Streetside

The missing dark patch is driveway **1094**, parcel 117091_906012. The bottom-right patch is **1092**, parcel 117050_906015. Neither is a public sidewalk or a road-marking defect. In this pair, the road already uses distant terrain on both sides of the switch. The surviving public walks, curbs and grates have separate renderers. A large part of each private driveway and its fine surface wear still follow the Cherry object's 795 m activation radius.

## Reproduce the observation

From the repository root run `node scripts/field/stroll/private-audit.mjs | cmp - scripts/field/stroll/private-streetside.json`. The script reads the fixed Streetside pack, replays source geometry, and compares every packed position, tag and UV byte. For new matching cameras pass the capture directory as the first argument and review the returned JSON separately. Do not replace the control. The fixed player passed `codesign --verify --deep --strict "Amherst Streetside.app"`. The screenshot logs name that player and report Apple M1 Pro Metal 1920 × 1080 offscreen.

Compare [inside](../../../output/stroll-fix-throat/stroll-throat-in.png), [outside](../../../output/stroll-fix-throat/stroll-throat-out.png) and [return](../../../output/stroll-fix-throat/stroll-throat-return.png). Coordinates are unscaled pixel centers from top left. Values are median RGB of a 21 × 21 square, including its center.

| Pixel | Source near face | Inside | Outside | Return |
| --- | --- | --- | --- | --- |
| 990, 794 | 1094, packet 3 face 3602, absolute 104627 | 71 73 81 | 145 139 133 | 71 73 81 |
| 1750, 995 | 1092, packet 5 face 3227, absolute 136687 | 71 74 82 | 105 109 80 | 71 74 82 |
| 960, 280 | Road control, neither private surface | 85 84 93 | 86 85 94 | 85 85 94 |

The switch uses **horizontal distance to (674, −1075)**. In `throat.csv`, the camera moves 0.20 m from 794.900 to 795.100 m radius at x = 646. Its height is 1,320 m above grade and vertical FOV 1.35°. The first two rays reach the pavement about 1,537 and 1,532 m from the camera in 3D. This is a magnified diagnostic. Ordinary driving visibility at that distance has not been established.

`FrontView` looks south. The audit projects each ray onto the graded source planes at +26/+36 mm, then tests the actual packed triangle. The inside 1094 hit is at (644.9775, −1099.1164) metres east/south. Its Y of −15.3834 would be −15.9545 on this 6 × 12 m horizon grid. The 1092 hit is at (619.5841, −1107.4050), Y −14.4750 versus −15.1881. The outside camera's recorded source hits are **counterfactual**. Its unoccluded background intersections are separately recorded in `far`. These are CPU estimates from the requested camera and terrain, with no depth-buffer or antialiasing readback. A new drape will change the projection slightly. Check the face interior, not a narrow edge.

## Packed ownership

The table gives half-open, zero-based triangle ranges within the original LoopPackets entry before splits. `private-streetside.json` adds the absolute Cherry face ranges, exact effective XZ rings, surface areas, XYZ/UV digests, anchor and parcel IDs, elevations and per-72 m bucket counts. Each `cheeks` range is separately verified RGB side faces immediately after the walk. The 2428 ring is the town outline transformed from its local survey frame. Use its hand-fitted `walkXZ` triangulation for the actual surface. Use the packed streams as authority at the 1077 sill too.

| Packet | Drive · local faces | Private walk · local faces | Existing separate ownership |
| --- | --- | --- | --- |
| 0 | 1078 [20460,20577) | 2427 [22457,22486) | East, both, retain custom sill and stairs |
| 1 | 1091 [3178,3343) | 2456 [4991,5058) | — |
| 2 | 1077 [44996,45168) | 2428 [24336,24391) | Porch, both, retain joint and wet normals |
| 3 | 1094 [3376,3642) | 2455 [5290,5357) | — |
| 4 | 1082 [3555,3807) | 2435 [5455,5597) | — |
| 5 | 1092 [3058,3252) | 2457 [4900,4969) | — |
| 6 | 1085 [3050,3218) | 2441 [4866,4942) | — |
| 7 | 1083 [2738,2896) | 2436 + 2437 [4544,4706) | StrollExtras drive only, retain seam |
| 8 | 1090 [3183,3400) | 2454 [5048,5094) | — |

The 2009 DRIVE-PAV and PWALK surveys inform `src/loopfront.json`. `scripts/loopfront.py` adds interpreted door and road connections, clips against the 24 ft roadway and joins 2436/2437. Plot 4571 uses `scripts/field/east/record.json`. The 1077 sill adjustment is in `scripts/loop-sites.mjs`, and 2428 in `scripts/field/hearth/approach.json`. These fitted rings include authored decisions. The numerical replay confirms the existing game geometry, not modern field conditions.

## Proposed implementation

* Transfer only **six drive tops (1,262 faces)** and **seven private walk tops (629 faces)** from Cherry. Keep 0 and 2 untouched, and leave the 1083 asphalt to StrollExtras. Select exact raw −2 and −17 spans before material compaction. DecodeSurface maps them to 8 and 22, and slot 8 can also contain −30 stair caps. Validate both packed streams before removing render indices. Keep existing contacts, overpasses, survey data and published public-walk assets unchanged.
* Follow terrain residency per piece, independently of the 795 m switch. Reuse exact original triangles while active, and interpolate their UVs on all nine published horizon grids at −0.54 m plus the original lifts. The 3 m cuts already respect the 72 m grid boundaries. Split 1094 and 2455 at x = 648, 1085 at z = −1080, and 2454 at x = 720. The last has 22 western and 24 eastern triangles. Provide a mixed-resolution return if their shared edge would be visible. Test all adjacent load and reversal states using the actual published grid.
* **Avoid suspended RGB details.** A dark joint, chips and leaves are generated separately by `weatherApron` at near grade. Side faces descend only 75 mm below the walk. Prove ownership of those RGB ranges separately and show them with the active tile, preserving any other foliage and props. Otherwise they can float above the lowered surfaces before Cherry deactivates. Check all porch and garage thresholds, particularly 1085 where some source ground is 85 mm below this distant grid. An unmodified persistent near mesh would alternate between floating and burial.
* Grade differences are signed near grade minus horizon grade at source vertices. `lipDelta6x12` samples drive vertices within 3.82 m of the registered Cherry axis. `adjacentRoad6x12` compares the closest centerline samples, not vehicle contact or a measurement of real-world road sag. The 1094 lip differs by 0.497–0.561 m and the adjacent road by 0.535–0.567 m. The common offset belongs to the horizon. Leave the roadway and vehicle grade unchanged. Across all nine grids these vertex ranges are diagnostics, not an absolute bound inside triangles.
* Replay both throat orders, the 3↔4 residency switch, 72 m axis changes, x = 720 mixed case, rain, and normal ground-level views. Require byte-identical near faces, no duplicate tops, matching +26/+36 mm lift within 0.1 mm and target ≤15 mean maximum RGB channel change on each interior patch with ≤25% over 15. Inspect the beige fringe independently before contemplating any atlas correction. No geometry change is included here.
