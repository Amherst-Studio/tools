# Cherry shell continuity candidate

This is a CPU proposal against the Bend sources. No Unity scene, release, test, mesh or save was changed. The staged code has not been compiled, profiled or seen in a native player.

## Integration

1. For a Bend-based test, add `BendHouses.cs` under `Unity/Assets/Amherst` and apply `hooks.patch` at project root with one stripped path component. Apply `feet.patch` to the new file to continue the 87 old timber feet down to the distant grade. The latter depends on the old 7741 deck at packet 8. See the replacement instructions below.
2. Validate the hooks in a fresh temporary directory with the commands below before applying any change to a subsequent candidate. Preserve the existing source and create a new baseline.
3. Keep Bend's original signed source hash gates, especially the Neighborhood.cs hash in scripts/field/bend/check.py. Run those against the Bend baseline. Pin an independent candidate manifest for the successor, preserving the existing direct and street runs. This proposal does not relax any old gates.

## Why the distant houses changed

`Neighborhood.MakeLoop` loads nine addresses and ten render packets. Packet 0 uses the East renderer and packet 2 uses Porch. Packet 9 is the island. The seven others become children of the radius-controlled Cherry prop group, which turns off at 795 m from east 674, south −1075. Their original signed renderers disappear at once. The detailed generic houses in active world cells are already skipped by `loopHomes`.

Every one of those seven addresses has exactly one HSE1 owner and one raw type 1 Skyline silhouette. None belongs to a roofline resource or storefront. HSE1 already wins over Skyline because ReadHomes reserves the address before the raw silhouette pass. The 715 faces seen outside the radius come from HomeElevations and GatherHomes, where the custom site no longer gets skipped. The patch retains each reservation and sill but does not enqueue a second kit. It leaves the raw type 1 fallback for all unrelated sites intact. A stale kit, address, packet length, overlapping leaf range or missing signed face fails load.

## Exact ownership against Cherry and LoopPackets

Offsets are triangle ordinals, local to the packet. The architecture occupies [0, shell). The deck includes the original windows, slider, handrails, chairs, planters and stairs from boards(). Local deck intervals are half-open. Both spans were reconstructed from the individual Model emitters and checked against every packed Float32 position and color/UV. Raw addresses use positive east and south.

| Packet | Address | Cell | Drive / deck | First run in Cherry | Shell | Deck interval | Kept | Old kit / faces | Minimum foundation cover | Max exposed timber |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 687.9, −1133.8 | 4, −8 | 1091 / 6021 | 39923 + 13461 | 3178 | 7198…11678 | 7658 | 36 / 103 | 1.750 m | .433 m |
| 3 | 651.4, −1132.4 | 4, −8 | 1094 / 6022 | 101025 + 16160 | 3376 | 7727…12875 | 8524 | 26 / 98 | 1.537 m | .443 m |
| 4 | 616.1, −1051.1 | 4, −8 | 1082 / 6014 | 117185 + 16275 | 3555 | 8249…13369 | 8675 | 29 / 98 | 1.343 m | .789 m |
| 5 | 609.9, −1137.4 | 4, −8 | 1092 / 6023 | 133460 + 14363 | 3058 | 7487…12275 | 7846 | 36 / 103 | .986 m | .650 m |
| 6 | 586.6, −1082.9 | 4, −8 | 1085 / 6016 | 147823 + 13391 | 3050 | 8114…11164 | 6100 | 28 / 94 | 1.371 m | .885 m |
| 7 | 742.5, −1069.5 | 5, −8 | 1083 / 6015 | 161214 + 13400 | 2738 | 7318…11842 | 7262 | 35 / 116 | 1.556 m | 1.473 m |
| 8 | 723.7, −1126.1 | 5, −8 | 1090 / 7741 | 174614 + 11464 | 3183 | 6604…8564 | 5143 | 33 / 103 | 1.704 m | .423 m |

See counts.json for bounds, hashes, lookup slots, exact walk IDs, residual yard faces and transfer rows. Packet 8 straddles x=720. Its whole shell stays with its original address in cell 5,−8. It is never cut at the cell seam.

## Rendering and grade

The new operation follows contact capture, wet normals, siding, curb and pavement moves and BDL1 compaction. The earlier foliage moves all begin after the selected intervals. It copies each retained vertex, normal and UV once and routes the existing 021 triangles without recreating deleted indices. The original cladding and roof share slot 7. Material 14 receives hearthGlass as before. Solar panels on packets 3 and 7 remain part of their shells. The yard, mailboxes, plants, island and other unassigned fragments still retire at 795 m. Generic foliage, leaves, paving, wet road surfaces, both special houses, actor collisions and packed data are untouched.

Each independent house is active if the Cherry prop group is visible, otherwise whenever the owning cell is within the original nine-cell Chebyshev radius and distance drawing is allowed. Its actual MeshRenderer is responsible for frustum culling. The objects and meshes are built once. The seven-entry dictionary is iterated by value without per-frame allocation. The existing shutdown loop releases both meshes. Existing ReturnCheck.HouseFaces counts close mesh bounds only. Its zero beyond 795 m does not measure the new distant submissions. GatherHomes counters likewise omit original Cherry houses. For native QA inspect both renderer activity and the actual lit output, including the type 1 and HomeSites alternate paths.

Minimum cover and maximum gap are calculated at the signed horizontal low wall edges and actual post bases, testing exact grade plane breaks for all nine 6/12/36 m combinations, including the −.54 m Horizon offset. All old wall bottoms stay buried. The timber bases have at least .0917 m burial on the current near grade but can lose contact on the lower grid. The optional patch adds four vertical sides at each of 87 lower posts/toes below their original caps. Each uses that source quad's stock UV, position in plan, normalized orientation and swatch, continuing down 1.66 m. The extra 696 triangles remain at least .186 m below the lowest grade at their lower ends. No caps, collision or new materials. This checks those measured edges only. Porches, garage lips, rails and landscaped ground transitions still need real camera review.

## Scale and performance

Across the seven packets the shell total is 22,138, plus 29,070 deck triangles. The optional foot geometry takes this to 51,904. No duplicate far copy, no blend and no change to unrelated draw distances. All seven visible could add eight near submesh submissions and expose 32 far submeshes before culling. The current seven HLO proxies share instanced batches, so removing them may save very few calls. These are CPU-side submesh counts, not measured HDRP passes or frame times.

The original packet 3 uses 32-bit indices for 28,009 drawn faces. Both partitions fit in 16 bits. Across all seven mesh payloads, 32 B per vertex plus indices gives 13,182,636 B before, 13,014,582 B split, 13,085,574 B with foot closures. This excludes object overhead, startup scratch arrays and driver allocations. Recheck a signed native 1920×1080 build, all six Bend radius rows, original street and rear approaches, warm/wet and evening views, nearest / most distant corners of the two owner cells, render thread submission, maximum wall and GPU intervals. A split changes object bounds and transparent sorting, so capture from both sides of the cutoff.

## 4591 successor

The current shell and deck 7741 in packet 8 must be replaced together. Running future.mjs independently builds the three existing proposed emitters in the order home4591, sash, approach4591. Full detail is 29,130 faces and 87,390 vertices. Reduced detail is 3,768 faces. Both carry 22 −30 tread caps, 77 −10 roof triangles and 72 −8 window triangles. Both have 107 sampled wall and stair bottom edges with about 1.372 m minimum cover on those grids. These are emitter checks only. No new signed parcel order is assumed.

When the full assembly is an exact contiguous 29,130-face prefix in packet 8, replace its row with (7237,−11261,33,NEW_FIRST_RUN,29130,29130,29130) using the actual run count and ASCII minus. Remove row 8 from the optional feet table. This keeps the replacement service flight with the new shell, with no second 7741. The existing uploader handles UInt32. The seven-house worst case before culling then becomes 75,195 original faces and 616 additional lower foot faces. If a different independent 4591 renderer is chosen, assign packet 8 to that single renderer and adjust the specific six-owner guard instead of rendering both. Do not remove the HSE1 reservation.

Recompute LoopPackets, BDL1, BFR1 and affected packet counts, apron and walk indices, landcover, lot floors, rail and concave contacts. Old 7741 rail and platform rows feed CherryLane.YardFloor and YardBarrier. Remove those stale contacts when the flight replaces them. The new −30 cap geometry maps to group 8 alongside −2, and the current loop uploader does not retain its generic buffers.walks. Capture the precise 4591 contacts before paving transfer, like East, and test both staircases and their approaches independently. Keep matching exact intervals and hashes for the old Bend baseline. A new survey-aware audit must cover the replacement.

## Repeatable local checks

From project root use Node 22 and python with the installed NumPy environment.

```sh
.cache/alignment/tools/bin/python -IB scripts/field/bend/distance/check.py
node scripts/field/bend/distance/future.mjs
```

The first command applies both diffs to a temporary source copy and checks the C# tuples. It reconstructs the individual spans in memory, compares counts.json and runs the unchanged BFR1 verifier against the revised code and original resources. It covers 3,696 grid combinations. The second command checks both variants of the proposed house independently. Neither runs a Unity player.
