# Porchlight · 175 Cherry Lane

[Play on Mac](../../../Amherst%20Porchlight.app) · [Front walk, 17.3 seconds](../../../output/porchlight-release-film/walk.mp4) · [From the sidewalk](../../../output/porchlight-release-home/sidewalk.png) · [The house from the north](../../../output/porchlight-review/north.png) · [From the east](../../../output/porchlight-review/east.png)

At 175, leave the car with **F**, walk up the driveway toward the garage and turn onto the short path beside the retaining wall. The porch steps are around the bend. The house is an exterior model. [Hearth](../hearth/README.md) describes the survey evidence and artistic choices. [Eastbank](../east/README.md) describes the pale blue house next door.

## What changed

The earlier player swapped 175 for a gray box at a horizontal distance of 795 m from the center of the loop. The paired images show the native player with the camera on each side of that switch. The distance is measured from the loop center, which is separate from the house. The camera is deliberately magnified to expose changes.

The revised player keeps the existing 175 mesh, siding, glass, rear deck, gallery, garage and retaining walls beyond this boundary. The private walk and driveway use the same survey edges and texture coordinates across nine coarse terrain grids. Extra vertical surfaces extend downward when the local terrain retires, so the walls, front steps and back posts reach the ground. These surfaces have no collision. The walk and drive used at normal gameplay distances are unchanged.

The original packed map still has 32,700 cells. The 56,404 triangles in the 175 packet are partitioned once after the siding transfer. The additional 187,192-byte PorchDistance resource contains nine visual paving alternatives and 204 vertical support triangles. The frozen [Eastbank](../../../.source-versions/eastbank-release-01/version.json) data provides the reference. The active project retains the previous browser build, saves and landmarks. There are no new licensed assets.

## Results from the signed player

* In a 27,234-pixel rectangle over 175, the share of pixels changing by more than 15 in any RGB channel between adjacent camera positions fell from 82.54% to 4.17%. The adjacent blue house stayed below 1% in its separate comparison. See [the exact test](check-switch.mjs).
* The closer 175 approach was checked in both directions, with identical [1,084 walking samples](../../../output/porchlight-release-walk/hearth-walk.csv) to Hearth. The [970 samples at 4571](../../../output/porchlight-release-eastwalk/east-walk.csv) matched Eastbank. Four image pairs were flagged for visual review because Hearth predates the new neighbor. The [review list](review.json) locks the eight exact PNG digests. Changed images require fresh review.
* The 175 movie contains 519 frames from a separately recorded inbound walk. Its motion trace matches the stills run. Weather captures include [day](../../../output/porchlight-release-weather/home-day.png), [dusk](../../../output/porchlight-release-weather/home-dusk.png), [mist](../../../output/porchlight-release-weather/home-mist.png) and [rain](../../../output/porchlight-release-weather/home-rain.png). The captures are from the game, with scripted inputs and a hidden HUD.
* The distant front stair can look unusually tall over the lower terrain. Small props including the hoop and planters now leave with the local cell, which can be earlier than in Eastbank. The sharp curb, other houses, and the [public path](STREET.md) still have separate distance transitions. Some player logs include thread finalization warnings during shutdown after the replay passed. No game crash was observed during these runs.

## Timing

The screen was locked. All three measurements used the M1 Pro, Metal, a 1920 × 1080 offscreen target, fixed physics steps, the same 1,633 updates and 195.10 m route through the right turn at the fork. The controller handled steering, braking and wheel contact. No human driver or live window frame-rate measurement was involved. These are timing samples from the signed build. Tests record time spent saving screenshots and exclude pre-drive settlement from the driving counts.

| Run | GPU p95 | Longest interval without an image write | Intervals over 33.33 ms while driving |
| --- | ---: | ---: | ---: |
| [No captures](../../../output/porchlight-clean/clock.csv) | 12.97 ms | 24.57 ms | 0 |
| [Start four seconds later](../../../output/porchlight-warm/clock.csv) | 13.06 ms | 24.61 ms | 0 |
| [With screenshots](../../../output/porchlight-shots/clock.csv) | 13.10 ms | 27.93 ms | 8 following captures |

The largest ordinary delay occurred 15.30–15.31 seconds after launch, at 98.52, 57.30 and 96.81 m respectively. Most of the time elapsed after the end of the frame and before the next input sample. No managed collection was recorded there. The evidence favors a startup-related wait, but it does not identify the cause. The earlier 92.79 ms Eastbank delay was not reproduced. Some initial settling frames exceeded 33.33 ms. A focused, native 1080p HUD test is still needed before claiming a 30 fps minimum.

## Reproduce

Use Unity 6000.7.0f1, the alignment Python, Node and the project root. The optional clock component runs only during explicit test replays. The scripted launches bypass ordinary saves. Use new output names for new runs. The checks read the existing evidence and signed player. The generator without flags checks its bytes against the installed resource. Its create flag requires an absent destination.

~~~sh
node scripts/field/porch/build.mjs
npm run check:porchlight
npm run check:east
npm run check:properties
npm run check:streets
npm run check:map
PARK_PLAYER='Amherst Porchlight.app' npm run check:park -- output/park-porchlight-audit
~~~

For new measurements, run these on an otherwise idle Mac with no second copy open. The test captures are deliberately offscreen.

~~~sh
app='Amherst Porchlight.app'
for mode in clean warm shots; do
  python3 -IB scripts/field/porch/clock.py "$app" "porchlight-audit-$mode" "$mode"
done
bash scripts/field/east/drive.sh "$app" porchlight-audit-window window
~~~

The last command opens the focused HUD test. Keep the display awake and the game in focus throughout. Its result is independent of the three offscreen tests.
