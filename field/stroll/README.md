# Streetside · Cherry Lane

[Play the Mac game](../../../Amherst%20Streetside.app) · [Walk the block](../../../output/stroll-fix-film/walk.mp4) · [See 175 from the sidewalk](../../../output/stroll-fix-walk/stroll-home-eye.png) · [Follow the curb](../../../output/stroll-fix-road/stroll-walker.png)

Use **M → Cherry Lane → Go There** to return to the block. This updates the shared save. Get out with **F** and walk past the red front door, the basketball hoop and the next driveway. The path bends to follow the street.

## What to look for

| Feature | First observation | Streetside result |
| --- | --- | --- |
| [Public sidewalk at 175](../../../output/stroll-review/sidewalk.png) | Porchlight lost the dark paving and exposed a pale strip as the terrain changed. | The sidewalk keeps its route and asphalt material. The grass on either side still changes in detail. |
| [Driveway 1083](../../../output/stroll-review/curb.png) | The first Stroll trial kept the apron at its old height. In the retired view only 1 of 34 samples along a 4.3 m curb cut still showed the lip. | All 34 samples pass in all six views. |
| [Storm drain](../../../output/stroll-review/drain.png) | When the road moved to a coarser model, the grate stayed behind. | Both inspected grates moved with the gutter. All five have matching near and distant geometry. Some loose leaves still float in these magnified views. |

Each comparison uses native player pixels from the same two cameras 20 cm apart. These are deliberately magnified inspections of the terrain switch. The [driver view](../../../output/stroll-fix-inlet/inlet-east-driver.png) shows the scale while driving. The [wet street](../../../output/stroll-fix-road/rain.png) uses the ordinary rain setting. A second diagnostic wets the ground under clear skies. In actual rain the fog makes the distant curb too faint to verify its contrast.

## What the player draws

- Keep the original 4,053 public sidewalk faces from nine survey segments. Thirty-nine faces crossed the wrong terrain boundary. Their render ownership now follows the ground underneath while the original walk contact stays in the source tile.
- Keep the original 3,064 curb and gutter faces. Split only where needed for terrain seams. The 158 driveway faces and 460 grille faces use the original colors, texture coordinates and near positions. Each distant piece follows the published terrain grid, with nine possible combinations of 6, 12 and 36 m spacing. Narrow end faces cover the joint when neighboring tiles use different heights.
- [Remove only the old pale path from the distant ground texture](ATLAS.md). Add 1,866 small grass clumps and 639 curled leaves along the edges of eight walks. These are artistic details, culled in 24 m groups beyond 92 m. They do not change collision.
- Preserve the original packed houses, drainage, roads, terrain, wheel surfaces and source survey. The 23 stream files and 111 geographic source files compare byte for byte with the [Porchlight release](../../../.source-versions/porchlight-release-01/). The [first trial](../../../.source-versions/stroll-trial-01/) retains the known apron and drain faults as a test case.

## Walking

Two independent runs of the signed game followed five town sidewalk centerlines for 42.377 m. Their 990-row movement traces were identical. The greatest offset from the measured centerline was 12.54 cm and the greatest floor change between updates was 8.58 mm. The sequence includes 247 samples on driveways and six camera changes. The broad brightness check excludes the six deliberate cuts. It does not detect every reflection or subpixel shimmer.

The 33-second movie encodes all 990 player frames at 30 fps. Capture was paced by the simulation. Its duration cannot establish display performance.

## Driving performance

[Drive past 175](../../../output/stroll-fix-shots/drive-189.png) · [See the blue house](../../../output/stroll-fix-shots/drive-171.png) · [Inspect the wheel trace](../../../output/stroll-fix-clean/controls.csv)

All three replays used the signed Apple Silicon app on an M1 Pro with Metal at 1920 × 1080. The 195.1 m route applies scripted keyboard commands through the normal steering, throttle and braking code. Each trace matches the earlier 1,633 control and wheel samples. The HUD was off, simulation ran at a fixed 60 Hz and rendering was offscreen. The Mac display was locked. The target remains 30 fps or better in a focused window.

| Run | Longest driving interval | GPU p95 | Updates over 33.33 ms |
| --- | ---: | ---: | ---: |
| [Standard start](../../../output/stroll-fix-clean/replay.csv) | 21.82 ms | 13.08 ms | 0 |
| [Longer warmup](../../../output/stroll-fix-warm/replay.csv) | 23.77 ms | 13.04 ms | 0 |
| [With eight PNG captures](../../../output/stroll-fix-shots/replay.csv) | 151.00 ms | 13.14 ms | 8 |

Each run had two longer intervals before driving. All eight long driving intervals in the last run followed image capture. At around 15.3 seconds of app uptime a smaller delay repeats, including at another point on the route when warmup is longer. Streaming took 0.024–0.027 ms at those updates, and garbage collection did not run. Most of the gap lies between the end of frame and the next input update. Its cause remains unknown. These results do not establish presented frame rate or sustained GPU utilization.

For measurements in a focused window, use `bash scripts/field/east/drive.sh "Amherst Streetside.app" streetside-window window` from the project root with an unlocked screen. The tool needs a new output name each time.

## What remains

The [private paving audit](PRIVATE.md) identifies two additional lost driveways at the far fork. The [distant road audit](BINDER.md) distinguishes lost asphalt texture from a missing driveway. A separate terrain switch turns part of the south bend green in a magnified view. The distant terrain also loses grass detail. The 0.54 m offset between terrain resolutions can create a visible step under magnification. Some older leaf clusters still use the near height in the distance. The [next property study](next/README.md) and [roof proposal](next/roof/README.md) evaluate the modeled walls and roof at two other homes against dated town records and laser returns. It is a proposal. It has not changed either home in this build.

## Reproduce

From the project root, `npm run check:stroll` reads the signed app, its packed content, two prior failures, the new camera views, walk, film and drive traces. The checks use the existing alignment Python environment, Node and FFmpeg. `node scripts/field/stroll/build.mjs` compares regenerated geometry to installed files. Its separate `--create` mode needs absent destination files. The [atlas procedure](ATLAS.md) is independent.

The [capture wrapper](run.sh) takes the signed app name, a fresh output key and a view group. For example, `bash scripts/field/stroll/run.sh "Amherst Streetside.app" street-inspection road` makes new road views. Use the earlier Porchlight wrapper for loop, steps and paving, and the Eastbank wrapper for detail, distance and drape. Run only one player at a time. The offscreen checks bypass shared saves.
