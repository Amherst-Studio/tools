# Keep 175 visible past the Cherry Lane cutoff

## Observed in Eastbank

Compare [inside](../../../output/eastbank-release-detail/east-loop-in-north.png) with [outside](../../../output/eastbank-release-detail/east-loop-out-north.png). The right-hand house at 175 loses its two rooflines, porch, garage, shutters, clapboards and drive. A plain grey box takes their place. The newly fitted 4571 at center remains stable.

Both cameras are at x 705.4 m. Moving north 20 cm changes the horizontal distance to the loop origin (674, −1075) from 794.900 to 795.100 m. The actual horizontal distance to 175 changes from 854.383 to 854.582 m. Of 27,234 pixels in [1570,461) to [1876,550) on the 1920 × 1080 frames, 82.54% change by more than 15 levels on at least one RGB channel. In [899,430) to [1123,602) around 4571 that fraction is 0.86%. The 3.4° overhead lens magnifies the change. Ordinary driving visibility at that distance remains unverified.

Reproduce from the project root with `/opt/homebrew/bin/node scripts/field/east/next.mjs output/eastbank-release .`. The probe replays the house in memory and checks both packed Float32 streams.

## Single owner

Town 4572, parcel 117100_905895, anchor (662, −12.367, −1016), yaw −2.851, cell (4, −8). Neighborhood.Stream cuts the entire cherry object at radius 795. Skyline.DrawSkyline then allows type 1 record 21317 at that anchor, scaled 23.6 × 6.25 × 14.1 m. There is no HomeSites row for 175. The ID 39 world entry owns the near door number and is skipped as a model. Preserve that label.

Reserve only Address(662,−1016) in the Skyline ownership set after ReadStorefronts and before loading silhouettes. Assert exactly one expected type 1 hit and no earlier owner. Give 175 its own root and the same active-cell or visible-through-nine-cells policy as EastDistant. Keep all other houses, the island and loop curb fragments on their existing parents.

## Exact geometry contract

Leave Cherry.bytes, LoopPackets.bytes, Hearth.bytes, East.bytes and world data byte-identical. Packet 2 has 56,404 triangles in 111 runs. The first starts at global triangle 53,384 and contains 47,641 faces in the released Eastbank pack. The first trial used offset 47,372 before the garden update. Resolve the start from the index at build time. Use these half-open ranges relative to the first run.

| Range | Ownership |
| --- | --- |
| [0,24336) | Persistent shell, porch, lattice and drainage. Includes 8 slate, 62 glazed and 688 LAP1 siding triangles. |
| [24336,24391) | Walk 2428. Preserve all 55 faces and 20.30457 m² including the joint. |
| [34348,36544) | Persistent rear deck, steps and rails before the picnic table. |
| [44996,45168) | Drive 1077 with 172 faces and 116.85885 m². |

Partition existing indices **after** ReadApproach and DressSiding. Re-decoding raw faces would lose wet normals and double the 688 transferred triangles. Parent the dedicated lapFinish mesh and the 9,719-face HRT1 gallery/garage/trellis section with the persistent shell. Keep hearthGlass and all material assignments. Preserve remaining garden, props, plantings, ground marks and contacts. Generate separate nine-variant far drive and walk drapes from the original UVs. Their entire footprint fits the same horizon-grid interval as 4571. Switch with actual cell retirement and PublishRidgeLot, never camera distance alone.

Add narrow, matching, downward extensions on the **far visual** supports only. At the north pair's 6 × 12 m grade the gallery and bottom front riser can clear ground by 0.209 and 1.031 m. Across the 9 possible grids the largest measured corner gaps are 0.560 m under the main base, 0.647 m under the connector, 1.268 m under the gallery and 1.837 m under the last step. Test the rear supports and retaining edges independently. Preserve existing tread levels and walking physics.

## Acceptance

* Keep Eastbank's signed checks and dated property references intact. Replay the old north pair as a failing control, then target less than 10% changed in the 175 garage region and re-run all 18 East surface checks. Also inspect 175 centered at x 662, z −1869.90943 ± 0.10 and at x 1466.80767 ± 0.10, z −1016. These are proposed cameras.
* Cross 3↔4 cells at z −1584 ± 0.10 and x 1152 ± 0.10 with the lens on the walk. Check both orders and delayed terrain publication, exact drive and walk UVs, +26/+36 mm lifts, zero duplicate faces, and ≥0.12 m burial under each extended support. Verify the original porch, path, garage, hoop and wet views, 175 walk, 4571 steps, route and native 1080p timing.
* Keep roadway and public sidewalk transitions as a separate project. They visibly blur in the same pair and need their own coverage and cost tests.
