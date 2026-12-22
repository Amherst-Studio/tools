# Study for TOA09 structure 3528

[The four elevations](faces.png) show an assembly check. This model is separate from the signed game. Run `node scripts/next-court/3528/assemble.mjs` to check the two exterior meshes against the measured roof. Three entrance positions and six deck openings follow the mapped paths and terraces. Finished floor levels, drainage details, window layouts and stairs remain estimates.

The asset is anchored in cell (1, −4), with 20.62 m² of the roof across the western tile edge. The western treads reach x=139.37 m. Preserve the owner, test collision and camera access on both sides of x=144, fit the rest of SWALK 1733, review the stepped seam and repeat the native visibility tests before adding this to the player.

This geometry belongs to the next building at 497 East Pleasant. It is independent of the Courtyard player. [Survey packet](packet.json) contains the source registrations, fitted plane statistics and credits. The [generator](roof.mjs) needs only that record and the existing model API.

Use `property3528(record)` to get `{collider,faces,appendRoof}`. Both near and distant meshes should call the same `appendRoof(m)`. The returned collider preserves the measured 26-corner outline. Keep the entire building with its stable anchor at east 152.4, up 12.857, south −461.4 in tile (1, −4). Both the projection and the collider reach tile (0, −4). Register collision queries from both sides. Avoid splitting or placing two copies. The eventual roof resource must preserve 3531 and its existing address.

## Evidence and assumptions

The five fitted sections use two gables and three shed slopes. The eastern roof plane continues over each projection. The rim uses the inferred underside elevation of 5.04 m above anchor from the first court. Near-collinear perimeter stations were aligned within 0.2 mm for the roof only. The D/E intersection lies 0.52 mm from the D ridge. Sharing the ridge station and lifting the E tip by 0.35 mm there avoids degenerate Unity normals.

The B/C overlap spans local v from −3.67772 to −3.47507 m. The model keeps both outside steps and uses the higher roof inside the overlap. The two planes meet at local u −2.734597. The three available returns differ from that reconstruction by approximately +0.047, +0.044 and +0.620 m, model minus observation. The last reading leaves the exact junction uncertain. The model adds no feature to explain an isolated return.

## Clearance study

The assembled geometry clears the recorded width of service drive 3438 by 2.92 m and wall 1110 by 8.85 m. Twenty-four of 36 deck rail boxes cross or lie west of the ownership boundary. The private entrances still need their shared eastern path. The proposed surface and service road must meet without obstructing the travel lane. Review the [projection report](../../../output/court-report/clearance-3528/metrics.json) and the current player together. Run `node scripts/next-court/stage.mjs` and `.cache/alignment/tools/bin/python -B scripts/next-court/audit.py` to check the packed Courtyard player from the project root.

## Checks from project root

```sh
node scripts/next-court/3528/check.mjs
.cache/alignment/tools/bin/python -B scripts/next-court/3528/projection.py
```

The first command checks world-space Float32 positions, winding, triangle normals, edge incidence, measured area, tile coverage, B/C samples, roof texture slot and collider coordinates. The second unions all top triangles independently against the town outline. This evidence covers geometry only. Native rendering, wall contacts and collision traversal are still untested.
