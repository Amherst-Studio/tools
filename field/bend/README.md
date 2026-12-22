# Bend · Cherry Lane

[Play on Mac](../../../Amherst%20Bend.app) · [Look up the lane](../../../output/bend-release-shots/drive-189.png) · [Walk toward the blue house](../../../output/bend-release-road/bend-lip-1085.png) · [Compare the road](../../../output/bend-study/compare.png)

## What changed in the game

Bend preserves 175 and the earlier property work. Six more driveway aprons and seven private footpaths now follow the ground beyond the old 795 m cutoff. Each uses its original outline and elevations nearby. At a distance the same outlines conform to the terrain under each property. An extra edge fills the gap on walk 2454 when one side changes detail before the other. Collision, surveyed heights and car handling are unchanged.

A second defect occurred at a different distance. The curved junction could turn green as a detailed tile left memory. The renderer now keeps the original terrain triangles and applies a 1024² image of the local ground to the relevant part of the hills. A narrow blend along the edge meets the surrounding atlas. [The source notes](BINDER.md) identify the 17 corrected JPEG blocks and the inferred grass edge at drive 1094. Individual fallen leaves stay with their ground cell up to 92 m. The 7,410 leaves use the existing colors, shapes and locations.

## Native evidence

The signed player produced 138 full-size 1920 × 1080 camera and walking frames plus nine driving frames. The four comparison crops use native pixels from magnified test cameras. The trees obscure the matching normal-angle distant shots. Use the [driver](../../../output/bend-release-shots/drive-116.png) and [sidewalk](../../../output/bend-release-walk/stroll-home-eye.png) views to judge the game at ordinary scale.

| Observation | Streetside | Bend |
| --- | ---: | ---: |
| Green road samples on the curve after the terrain change | 120 of 159 | 0 of 159 |
| Curve samples changing by more than 15 levels in any channel | 122 of 159 | 4 of 159 |
| Interior pavement samples crossing the same threshold | 342 of 1,935 | 71 of 1,935 |
| Visible bright brown samples beside driveway 1094, detailed view | 33 of 52 | 0 of 52 |

The 84 raised curb reference points stayed in place after reprojection. The exposed portions of all 13 paving surfaces passed. **Eight wider comparisons remain flagged.** Four are on paths 2441, 2436, 2454 and 2455 as the houses switch models. Three are near the end of 2454 at different angles. The last is a partial view of 1092. The test reports the original measurements before checking visible paving separately. It fixes the eight reviewed results to this capture set and rejects changed failures. Compare [the approach](../../../output/bend-release-radius/bend-east-in.png) with [the other side of the cutoff](../../../output/bend-release-radius/bend-east-out.png). Fog tests do not establish distant legibility in heavy rain.

The 42.38 m sidewalk test logged 990 samples. The 195.10 m keyboard replay matched Streetside for 1,633 updates at trace precision, with four wheel contacts and at least 2.117 m of recorded edge clearance. It used a fixed 60 Hz simulation. The [clean](../../../output/bend-release-clean/replay.csv) and [warm](../../../output/bend-release-warm/replay.csv) runs used Metal on the M1 Pro with HUD and VSync disabled, rendering offscreen at 1920 × 1080. The Mac was locked.

| Timing in milliseconds | Clean | Warm |
| --- | ---: | ---: |
| Longest driving interval | 22.84 | 21.76 |
| GPU time at the 95th percentile | 12.93 | 12.85 |
| Longest GPU sample | 28.78 | 28.11 |
| Longest settling interval before driving | 45.20 | 61.08 |

No ordinary driving interval exceeded 33.33 ms. A separate [capture run](../../../output/bend-release-shots/replay.csv) recorded eight delays after PNG readbacks, up to 142.22 ms. The slowest ordinary update recurred near 15.3 seconds after launch without a matching collection or streaming spike. Its cause is open. These results leave native **1080p at 30 fps** with a visible HUD unverified. GPU utilization over a long trip was not measured.

## Next house and distant views

The [current porch](../../../output/bend-release-road/bend-eye-2454.png) has a step partly buried by asphalt. The [proposed entrance](../../../output/bend-study/eye-2454.png), [threshold](../../../output/bend-study/threshold.png), [whole house](../../../output/bend-study/face.png) and [rear](../../../output/bend-study/rear.png) are CPU projections using diagnostic colors. This proposed house is **outside the game**. The number 4591 identifies a town structure.

* The [town perimeter and historical laser survey](../stroll/next/README.md) support the garage angle, the front gables and a chimney on the right-hand return. The existing three matching dormers came from a width rule. The [roof study](../stroll/next/roof/README.md) found weak support for those shapes. The proposed envelope reduces median vertical error at 1,245 shared points from 366 to 65 mm. Seven large discrepancies remain near the small gable. Current paint, materials, windows, tread count and later changes are uncertain.
* The [house](SHELL.md) has 22 measured perimeter corners and 39 openings. The near and distant versions keep the 36 glazed window locations. The [entrance](REGISTRATION.md) checks 305 garage contacts and 370 samples along the walk. Four adjacent path faces cover the entire 1.39 m step edge. The center rise at the toe is 153 mm, ranging from 131 to 186 mm along the slope.
* The [placement audit](placement/README.md) shows an old rear railing would block the new stairs. Six old floor contacts would lift the player by up to 1.07 m. Replace the old geometry and its contacts in a single pack, retain the 11 new probes and test the walk in both directions. Recompute the driveway split at x = 720 m and check the garden and surveyed lamp.
* The [distant house proposal](distance/README.md) keeps the seven original houses and decks in view instead of exchanging them for generic models. It remains outside Unity. Its 51,208 source faces and 87 post bottoms were checked against these specific lots. Verify actual appearance, draw cost and both sides of the cutoff before adoption.

## Reproduction

Run from the project root with Node 22, the existing GIS Python and libjpeg-turbo. The acceptance script reads the signed player, original Streetside inputs and saved captures. It does not start the editor or touch a save. It also checks the separate study. The map suite includes 52 checks.

```sh
npm run check:bend
npm run check:map
npm run check:properties
npm run check:streets
PARK_PLAYER="Amherst Bend.app" npm run check:park -- output/park-bend-repeat
```

For new diagnostic shots use a fresh key and one player at a time. The focused-window run requires an unlocked display. The street camera group called road here targets the bend. The older Cherry front views use the Stroll wrapper. The earlier walk movie linked under Streetside belongs to that release.

```sh
bash scripts/field/bend/run.sh "Amherst Bend.app" bend-inspect road
bash scripts/field/bend/run.sh "Amherst Bend.app" bend-curve binder
bash scripts/field/stroll/run.sh "Amherst Bend.app" bend-cherry-inspect road
bash scripts/field/east/drive.sh "Amherst Bend.app" bend-window window
```

[page.mjs](page.mjs) decompresses the saved dry capture in [page.rgba.z](page.rgba.z), checks its SHA-256 and verifies all channels of BendPage.png. [BendBake.cs](../../../Unity/Assets/Editor/BendBake.cs) is the editor-only source for this page. The authoring log had an editor search-index error. The page hash, final player texture and rendered samples were verified independently. For alternate geometry views, run [plates.mjs](plates.mjs) and [landing.mjs](landing.mjs) with a fresh, existing output directory. Only the first command accepts `--far`. Use [compare.mjs](compare.mjs) with a new PNG path for the matched crops.
