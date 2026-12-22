# Two separate ground corrections in Cherry Lane cell 4,−8

The prior Streetside control is [the actual north-facing return](../../../output/stroll-fix-binder/binder-throat-live.png), its [retired terrain](../../../output/stroll-fix-binder/binder-throat-ridge.png) and [return](../../../output/stroll-fix-binder/binder-throat-back.png). The separate 795 m throat captures exercise Cherry object visibility. Both of those use distant terrain, so they cannot test the page switch.

## Sources and limits

* The curved south return follows the 22 historical ROAD 5 vertices recorded in [cherry-throat.mjs](../../cherry-throat.mjs) from the [town's 2009 Landbase](https://www.arcgis.com/sharing/rest/content/items/8ac63f8b93674729b2c7c0a3bb53ac39/data). The endpoint blends are inferred. [The 159 half-metre samples](../../pavement/south-texels.json) are the exact registered difference in the existing road raster. Their footprint is 39.75 m². They remain unchanged in world.bin. Earlier verges survey page 4,−8 (SHA-256 9d537a478282e6b1c9056814399c3c868e561f33b0dcf2e141e0783fcb2ffa63) contained turf at 144 of those centers using nearest observation and G minus B ≥15. That predated the registered correction.
* The east side of [drive 1094](../../../src/loopfront.json) had a tan proxy extending up to .8 m outside its current edge. In Streetside, 77 warm centers plus 56 blending samples lay on the grassy side of the measured footprint. The one brown road tie at index 33839 stays. Each of [the 133 replacements](1094.json) borrows only RGB from verified grass directly east in the same raster row, .5–2 m away. This is an inferred turf continuation. The driveway face, public and private walks, walk contacts, vehicle traction, underlying terrain, alpha and placement logic are unchanged.
* A single dry Metal sRGB GroundMix capture at 1024² after the visual-only grass substitution supplies both fixes. SHA-256 2848c3097f2417d143428b46fe67d9896b789e1591c865adaf836513f72733f9. Row zero is the north side. The corrected road centers have a median green minus blue of 1 versus 47 if flipped. [return-rgb.json](return-rgb.json) records the 113 samples used in the long-range atlas. The high-resolution texture is prepared separately by [page.mjs](page.mjs).
* The distant JPEG samples are 1.125 m across. A 9 × 9 eighth-metre grid per sample identifies every positive overlap with a new half-metre source pixel. This selects 51 road and 62 driveway texels. Exact Streetside pre-encode RGB comes from the earlier [Stroll source](../stroll/stroll_atlas.py). All 468 quantized blocks of that crop are checked, 451 retained. Exactly 17 JPEG blocks change in a 16 × 64 rectangle at (4208,5136) in the 8192² image. The entire exterior coefficient stream matches. Outside the 113 selected pixels, chroma sharing changes at most 12 levels inside the replay crop, with only 2 pixels above 9. The ledger verifies the original and resulting digest.

## Verification

Run these in the project root with Node 22, GIS Python and libjpeg-turbo.

~~~sh
p=.cache/alignment/tools/bin/python
d=scripts/field/bend
capture=bend-release
"$p" -IB "$d/visual1094.py"
"$p" -IB "$d/bend_atlas.py" --verify Unity/Assets/Resources/DistantStreets.jpg
"$p" -IB "$d/check_binder.py" --control
"$p" -IB "$d/check_binder.py" --after "output/$capture-binder"
~~~

The optional `--capture .cache/bend-run/mix2/bend.rgba` compares the original raw page with the saved samples. To replay without modifying the game, replace `--verify` and its argument with `--build` and a fresh directory name. The frozen Streetside JPEG restores the prior fallback when paired with its historical sources.

The camera moves 20 cm across z−1584, reversing once. The two overhead images use the live 3 m and far 6 × 12 m terrain grids. Measured heights predict 8.12 pixels median displacement on road samples at this 2.13° diagnostic FOV. The guard reprojects points before reading colors. On Streetside the raised curb's bright crest tracks all 84 projected anchor normals to .16 pixels median residual and .54 pixels p95. In contrast, 120 of the 159 road locations turn green, 122 change by more than 15 in any channel and none change on return. Median 14 cm contrast in the road interior falls from 5 to 1. The dedicated normal-FOV binder pair is obstructed by trees. It cannot establish visibility at ordinary driving angles.
