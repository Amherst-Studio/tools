# Court Drive at 497 East Pleasant Street

[Play on Mac](../../Amherst%20Court%20Drive.app) · [Walk to the middle door](../../output/drive-final-east/walk.mp4) · [Compare the driveway](../../output/drive-report/pairs/parking-slip.png) · [See the parking area](../../output/drive-report/pairs/exit-plan.png)

Search for **East Court** on the map, press **Return** and choose **Go There**. The [earlier reconstruction](../next-court/README.md) is included. The uphill drive continues beyond the red door. The older East Court app remains available. Quit one copy before opening another.

## Evidence and boundaries

- [Town parking area 111](../next-court/lot-exit.json) connects to road 3418. [Area 179](../next-court/throat.json) connects to road 471. Their original outlines and walk 1733 take precedence. [Connector pieces](../next-court/supplements.json) fill two gaps identified with later aerial evidence. Their exact edges remain estimates.
- The [observations](../next-court/south-evidence.json) and [paint coordinates](../next-court/south-paint.json) distinguish partly hidden lines from clear ones. Registration uncertainty is roughly 30 to 50 cm. Some bays conflict with an older island, and the symbols and posted signs are unresolved. The reconstruction omits those details. See [credits and source terms](../../CREDITS.md).
- [Packing checks](../../output/park-drive-verified/check-exit.log) retained 32,698 cells byte for byte. In the other two, all 50,029 earlier faces are present. The two principal patches cover 614.42 and 19.47 m². We checked 2,463 points on the small connecting edges and 3,645 points on the main connections. The asphalt retains the underlying grade. Vehicle contacts, routing, the source building and the distant roof mesh are unchanged.
- The [asphalt checks](../../output/park-drive-verified/check-mask.log) changed 109 samples on the connector. The [end of road 3418](../../output/park-drive-verified/check-cap.log) required 56 additional RGB samples. The markings and the observed pavement are evidence for this block only.

## Native checks

The candidate completed 22 offscreen sequences, with 381 stills and two films. Two final changes corrected a narrow crack and 11 mm lip, and a shoulder tint inside the lot. We reran the affected views and the walking and wheel tests on the signed release. The full earlier suite and the targeted final checks are distinct.

- The [street comparison](../../output/drive-report/building/street.png) starts from Courtyard. The [lot comparison](../../output/drive-report/pairs/exit-north.png) starts from East Court. Each uses the same camera in each version.
- [Ten exit cameras](../../output/drive-report/lenses.json) passed registration and obstruction checks. The [overhead measurements](../../output/drive-report/line.json) show a drop in median brightness difference from 51.33 to 4.33 at the former boundary and from 26.94 to 4.66 at the pale ring after the last change. Faint material transitions, stepped grass edges and the different road surface at 471 still show.
- A stricter optional check found that rendering the entrance first versus eighth does not produce identical PNGs. The [older](../../output/drive-report/baseline-pixels.json) and [newer](../../output/drive-report/control.json) duplicates register with no pixel shift. For comparisons use the same sequence. All ten earlier baseline PNGs repeated byte for byte in order. Four final views repeated exactly, including the plan. The [remaining differences](../../output/drive-report/recheck.txt) averaged at most 0.0031 levels per channel on a 255 scale. Columns report the view, differing pixel count, mean channel error, count above eight levels of average error, maximum and affected bounds above eight.
- The [walking log](../../output/drive-final-east/run.txt) includes 1,661 contact probes, 36 rail checks and near, distant and return states. The [504-frame film](../../output/drive-report/film.json) uses scripted gaze and an instantaneous exit. The [steering and braking replay](../../output/drive-report/replay.log) drove 135.75 m with 1,090 of 1,090 grounded samples. All these views ran in Metal at 1920 × 1080 offscreen. The fixed clock cannot establish foreground frame times or sustained 30 fps.

## Repeat on the matching source

Use the source version `court-drive-release-01`. Keep the older Courtyard and East Court baselines and the recorded captures for comparisons. Run one player at a time. Replace the example key for subsequent runs. The [build wrapper](../next-court/build.sh) refuses existing app names.

```sh
python3 scripts/source-snapshot.py compare court-drive-release-01
npm run check:map
npm run check:properties
npm run check:streets
PARK_PLAYER="Amherst Court Drive.app" npm run check:park -- output/park-drive-repeat
AMHERST_PREVIEW=drive-court scripts/check-pavement-player.sh
AMHERST_EAST_FILM=1 AMHERST_PREVIEW=drive-court scripts/verify-pavement-player.sh drive-repeat-all --offscreen
scripts/next-court/film.sh drive-repeat-all
node scripts/next-court/east-motion.mjs drive-repeat-all-east
node scripts/next-court/scan.mjs drive-repeat-all-east drive-repeat-all-wing
node scripts/exit-court/exit-lenses.mjs output/drive-repeat-all-exit
node scripts/exit-court/exit-pairs.mjs output/drive-repeat-all-pairs output/drive-repeat-all-exit
node scripts/exit-court/line-check.mjs output/exit-before output/drive-repeat-all-exit
```

## Next property

The [3515 survey record](3515/packet.json) and experimental modules are staged separately. This release still shows the [old shop](../../output/drive-before-3515/from-3528.png). Use the [27 original views](3515.csv) and [four supplementary views](3515-extra.csv). The western canopy hides [one roof joint](../../output/drive-before-3515/roof-cd.png), now visible from [the east](../../output/drive-before-extra/roof-cd-east.png). Check the two trunks and shrub against deck 3828 and walk clearances before any vegetation change. Preserve the existing baseline, compare both sides of the 144 m seam and verify the distant silhouette, collision, private walks and front steps in the native player. Door, window and roof joint estimates still need corroboration.
