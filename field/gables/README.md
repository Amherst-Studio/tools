# Gables · Seven Cherry Lane houses

[Open the Mac game](../../../Amherst%20Gables.app) · [See the change](../../../output/gables-review/houses.png) · [Drive around the bend](../../../output/gables-release-shots/drive-189.png) · [Walk toward the mailbox](../../../output/gables-release-walk/stroll-neighbor-drive.png)

## What shipped

In Bend the houses switched to simpler buildings 795 m from the center of the loop. A two-story house could turn into a bungalow. In Gables the seven houses keep their own rooflines, window openings, garage wings, deck boards, stairs and solar panels beyond that distance. These are the same properties as the close view in Bend. The distance correction does not validate their architectural accuracy against current Amherst.

At load time the renderer extracts 22,138 house faces and 29,070 deck faces from the property packets after the game has read the original walking surfaces. Every selected vertex retains its position, color and normal. The 87 timber post extensions fill space under the old bases on coarser terrain. The old type identifiers stay reserved so no second house appears. The seven addresses use up to eight more close-range draws and 32 distant draws before frustum culling. The mesh buffers use 97,062 fewer bytes by calculation. This is a buffer estimate only.

## Verification

The [image comparison](QA.md) uses magnified views of each house from 794.9 m and 795.1 m. The new fronts lost at most 2.17% of their sampled pixels to a change of more than 15 levels in any channel, versus 80.31% in the worst old view. All 14 roof regions had zero samples over that threshold in the crossing comparison. The [fourth house](../../../output/gables-release-front/gables-4-front-out.png) retains its hip roof. The [seventh deck](../../../output/gables-release-deck/gables-7-deck-out.png) keeps both the platform and the roof panels.

All four prior broad driveway alarms at the house cutoff cleared. Three at the step on path 2454 and one cropped view of 1092 remain in the report. The player also loses some flower beds, foundation shrubs and a curved wall at distance. The [neighboring entrance](../../../output/gables-release-road/bend-eye-2454.png) still has a partially obscured lower step. The [replacement study](lot/ASSEMBLY.md) is separate from Gables.

The signed Apple Silicon app passed the property, street, 52 map and Village Park checks. No changes to the 23 streamed files, 111 source files for geography, 72 embedded assets or save format were required. Controls and wheel response matched the preceding build at all 1,633 updates on the 195.10 m route. The walking test logged 990 samples over 42.38 m.

## Frame pacing

The Mac was locked. The Metal player rendered into a 1920 × 1080 target with the HUD hidden. This fixed-step replay measures work between updates and cannot establish visible-window performance.

| Recording | Longest ordinary interval | GPU readings available out of 1,633 |
| --- | ---: | ---: |
| [Clean](../../../output/gables-release-clean/replay.csv) | 25.55 ms | 1 |
| [Warm](../../../output/gables-release-warm/replay.csv) | 22.63 ms | 1,633 |
| [Capture](../../../output/gables-release-shots/replay.csv) | 24.88 ms | 25 |
| [Clean repeat](../../../output/gables-repeat-clean/replay.csv) | 29.99 ms | 2 |

All 6,524 ordinary driving intervals were within 33.33 ms. Each run had one settling interval over budget. All eight PNG capture delays exceeded it and the longest took 158.47 ms. Only the warm run has full GPU timings, with 12.75 ms at the 95th percentile and 27.84 ms maximum. Sparse GPU readings cannot establish a comparison. The long interval about 15.3 seconds after launch appeared at different positions with no matching garbage collection or streaming spike. Its cause remains open.

## Repeat from the project root

Use Node 22 and the existing GIS Python. The timing command has its own status. It returns 3 on this evidence for incomplete GPU data. Preserve that limitation when reporting the rest of the results.

```sh
npm run check:gables
python3 -IB scripts/field/gables/timing.py --repeat-clean output/gables-repeat-clean
```

The [capture tool](run.sh) accepts a signed app name, a fresh output key and a view group such as front, deck or stair. For a focused test on an unlocked Mac use the prior [window driver](../east/drive.sh) and add its resulting folder via `--window` to the timing command.

## Separate property rehearsal

Run `bash scripts/field/gables/stage.sh study-4591` with a fresh final argument. This materializes the property under `.cache/gables-study-4591`. It runs the [stair and contact checks](contact/README.md), [world cell replay](cell/CELL.md), [frontage checks](fronts/FRONTS.md), [leaf and curb checks](leaves/README.md), [material correction](lot/roof.mjs) and [compiled walking reader](step/README.md). The [migration notes](migration/README.md) describe the earlier tests that need their own frozen data when promoting this work. The study retains the earlier three-dormer house in the baseline. The replacement follows the 22 measured corners and historical roof returns. Window placement, finish, tread count and changes after the survey remain uncertain.
