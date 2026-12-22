# Homeward · 175 Cherry Lane

[Play the native Mac build](../../Amherst%20Homeward.app) · [Before and after](../../output/homeward-report/compare.jpg) · [Driver view](../../output/homeward-final-175/driver.png) · [Rain](../../output/homeward-final-loop/rain.png) · [Town walk](../../output/homeward-final-main/bookstore.png)

The best place to see this change is by the basketball hoop. Press **F** to step out on Cherry Lane, then look up at the garage and the left end of the house. The small upstairs window now sits completely above the shingles.

## What the records support

Property `117100_905895` keeps its [OSM outline and fitted measurements](../../src/cherry-home.json). The [2009 town survey](https://www.arcgis.com/home/item.html?id=8ac63f8b93674729b2c7c0a3bb53ac39) identifies structure 4572, driveway 1077 and walk 2428. Fifteen [2015 USGS laser returns](https://usgs-lidar-public.s3.amazonaws.com/USGS_LPC_MA_ME_MA_QL1_UTM18_L1_2015_LAS_2018/ept.json) line up along the outside wall. A further 43 returns beyond the earlier roof edge fit the same slopes within 25 cm. [Credits and terms](../../CREDITS.md#homeward) apply.

| Feature | Pavement | Homeward | Basis |
|---|---:|---:|---|
| [Garage width](../../output/homeward-final-175/drive.png) | 8.15 m | 9.43 m | Outer wall moved out 1.28 m. Its fitted location is 12 mm from the laser strip median. The roof retains the 39 cm overhang. |
| [Recess from porch](../../output/homeward-final-175/roof.png) | 5.73 m | 6.63 m | The driveway ends at local v +0.384 m. The wall is placed at +0.39 m. |
| [Door center](../../output/homeward-final-175/sill.png) | u −9.01 m | u −9.92 m | Centered on the town driveway edge. The opening width of 4.99 m is an estimate. |
| [Upper side window](../../output/homeward-final-175/sash-roof.png) | About 49% covered | Clear | Raised 1.227 m to leave a 5 cm minimum sill gap. Its actual position is unknown. |

The earlier garage wall protruded 52 cm through the roof. The main roof trim protruded up to 24 cm. Both clear the shingles now. A new 3.92 m² connection meets the garage sill without moving the rest of the driveway. In the [player survey comparison](../../output/homeward-final-loop/player.json), modeled driveway 1077 covers 97.75% of the town polygon. Its intersection divided by the union is 95.33%. These figures measure agreement with historical data. They say nothing about current colors, doors, windows or landscaping.

## Preservation and acceptance

- The [garage comparison](../../output/homeward-report/packed.json) records the changed wing, windows, threshold, seal, and 21 displaced grass clumps. The [main roof comparison](../../output/homeward-report/main.json) covers the upper siding, gables, 17 small porch joins and a narrow board behind the rear eave. Continuous boards replaced split boards. The roof planes retained their original coordinates. The slate texture stays within the shingle field to avoid a repeated strip of flashing.
- The [signed bundle readback](../../output/homeward-report/verified-bundle.json) verifies the game's packed resources. The [nine loop lots](../../output/homeward-report/properties-final.json) and [66 neighbors](../../output/homeward-report/neighbors.json) have individual comparisons. Inspecting [32,700 cells](../../output/homeward-report/world.json) in world.bin showed only two changed collision rectangles, in cell 4,−8. Cherry Lane house detail and grass masks are packaged separately. The [street repairs](../pavement/README.md) are carried forward.
- The [22 matched 1080p cameras](views.csv) include the [porch](../../output/homeward-final-175/porch.png), [gable](../../output/homeward-final-175/gable-end.png), [eaves](../../output/homeward-final-175/soffit.png) and [back deck](../../output/homeward-final-175/deck.png). The far camera sees mainly trees, so these views do not establish every distance transition.
- The [native walking check](../../output/homeward-final-walk/run.txt) tested 99 approaches to the garage, walls, railings, deck, 1,898 steps on 66 private walks, 22 parked contacts, 22 public walk sections and 315 landing points. The [scripted drive](../../output/homeward-final-wheels/run.txt) uses the regular input and wheel path. Its fixed simulation clock cannot measure foreground frame rate.
- The [character and vehicle checks](../../output/homeward-final-cast/review/coverage.json) passed all six pairings, twelve stride checks and two drives. Entering the car still cuts directly to the seat. The [13.83-second clip](../../output/homeward-final-film/cherry.mp4) contains 415 frames. The [motion check](../../output/homeward-final-film/review/film.json) found no large flashes in the central image outside input changes. Local flicker remains possible. The Mac was locked, so the native 1080p tests ran offscreen. The display frame rate remains unknown.
- Remaining issues include a small overlap between a rear window and the inner rake trim, the shallow soffit masking the tops of the front windows, an uneven door seal on the sloping driveway, and angular shading on wet pavement. The overcast and rain captures still need assessment in a live window. The next school-route survey covers the [Village Park bus bays and crossing](https://www.amherstma.gov/DocumentCenter/View/43857/4d-Acquisition-of-Easements---Multiple-Wayspdf?bidId=#page=5).

## Reproduction on this Mac

The [local release snapshot](../../output/homeward-report/release.txt) is `homeward-release-01`. Source and data were saved locally on APFS with their hashes. The signed Apple Silicon app remains separate, with a local ad hoc signature. The source versions `pavement-release-01` and `homeward-garage-01` are local comparison inputs. The second contains the isolated garage revision before the main roof change. Current geometry signatures also run without either source version. The GIS comparison requires the local landbase and USGS point cache. Use the project root.

```sh
npm run check:map
npm run check:streets
npm run check:properties
node scripts/homeward/negative.mjs
node scripts/homeward/garage-check.mjs
python3 -B scripts/homeward/check-world.py
.cache/alignment/tools/bin/python -B scripts/homeward/check-main.py
.cache/alignment/tools/bin/python -B scripts/homeward/measurement.py
.cache/alignment/tools/bin/python -B scripts/homeward/intersections.py
AMHERST_PREVIEW=homeward scripts/check-pavement-player.sh
AMHERST_PREVIEW=homeward scripts/verify-pavement-player.sh "homeward-$(date -u +%Y%m%dT%H%M%SZ)" --offscreen
```

For the real-time keyboard test on an unlocked display with no other game running, use `AMHERST_PREVIEW=homeward scripts/verify-window.sh "homeward-$(date -u +%Y%m%dT%H%M%SZ)" -manualRide`. Use `-loopReturn` separately for the longer guided route. The target remains native 1920 × 1080 at 30 fps or better.
