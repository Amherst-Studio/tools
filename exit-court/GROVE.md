# Grove at 497 East Pleasant Street

[Play Grove on Mac](../../Amherst%20Grove.app) · [Walk from the car](../../output/grove-release-trip/walk.mp4) · [Approach from the next court](../../output/grove-release-pairs/from-3528.png) · [Middle door](../../output/grove-release-pairs/door-3322.png) · [Rear steps](../../output/grove-release-pairs/deck-3835.png)

Quit older copies with **⌘Q** first. They share the save. Press **M**, choose **Find a place, street or intersection**, type **Grove at 497**, press **Return** and select **Go There**. This is a game search label for the parking area at Village Park. Step out with **F**, cross the parking lot, turn right on the path and take the left spur to the north entrance. You can climb the front steps and walk around to the decks. The interiors are closed.

Move with **WASD**, run with **Shift** and change the camera with **C**. Try **Y** for weather and **T** for time. While stopped use **N** to change traveler, **B** for a different car and **K** for paint.

## What the records support

The [survey](3515/packet.json) ties Town structure 3515 to a 24-corner outline, three approach paths and six individual deck outlines. The earlier generic shop at this anchor was removed. A [roof check](../../output/grove-confirmed/grove-returns.log) compares the model with 1,014 laser returns. The median discrepancy is 1.7 cm. Seven returns differ by over a metre, with a maximum discrepancy of 2.66 m. This is a fit check against the source data. The roof break remains an interpretation.

The [sources and rights](3515/SOURCES.md) and [facade notes](3515/facade.md) distinguish this address from examples elsewhere in the complex. The available exterior photo identifies the complex. Window positions, glazing, colors, step construction, some path details and plantings still need property-specific confirmation. The nearby buildings include placeholders.

## Native player checks

- The [packed comparison](../../output/grove-confirmed/check-grove.json) against Court Drive preserved 32,698 of 32,700 cells byte for byte. It retained 11,930 earlier surface faces and 165,888 ground samples in the two affected cells. Close and distant copies share 58 pane identifiers and 216 roof faces. The apron crosses into the adjacent cell.
- The [approach tests](../../output/grove-release-main/run.txt) cover nine landings, 36 guard contacts and the change between close and distant geometry. [Three additional views](../../output/grove-release-spur/run.txt) exercise the apron when the building and path load independently.
- The final [walk replay](../../output/grove-confirmed/inspection/trajectory.json) covers 27.22 m and two rises over 541 frames. The player and camera paths matched the earlier candidate. The [keyboard driving replay](../../output/grove-release-wheels/run.txt) covered 135.75 m, including steering, braking and a stop, with 1,090 of 1,090 grounded samples.
- The [broader candidate run](../../output/grove-report/inspection/suite.log) included the [Cherry Lane driver view](../../output/grove-final-175/driver.png), three travelers, two cars, earlier properties and walk tests. The subsequent visual fix changed a [32 × 48 patch of the distant ground texture](../../output/grove-confirmed/inspection/audit.json). The final player repeated targeted views, the walk, the keyboard drive and packed checks. It did not repeat the entire candidate suite.
- In [19 sample pairs](../../output/grove-confirmed/inspection/seam.json) across the lawn boundary, the median difference on a 0–255 brightness scale fell from 63.01 to 5.21 at unload. The comparable close and return measurements are 3.93 and 2.55. Distant grass remains soft under magnification. Small trim and foliage can still change at distance.

These are 1920 × 1080 offscreen Metal renders on the M1 Pro. The film uses a fixed step at 30 frames per second. The locked session prevented a live HUD and presentation timing check. The native 1080p target remains a minimum of 30 fps in play.

## Reproduction

Use the matching local source version `grove-release-01`. Keep the [older Court Drive](README.md) and Grove players intact. The build wrapper `scripts/next-court/build.sh` takes a fresh name and refuses existing destinations. Run from the project root with new report names and one native process at a time.

```sh
codesign --verify --deep --strict 'Amherst Grove.app'
npm run check:map
npm run check:properties
npm run check:streets
PARK_PLAYER="Amherst Grove.app" npm run check:park -- output/grove-pack-repeat
AMHERST_PREVIEW=grove bash scripts/check-pavement-player.sh
bash scripts/exit-court/grove-run.sh 'Amherst Grove.app' grove-repeat-main main
node scripts/exit-court/check-render.mjs output/grove-repeat-main
bash scripts/exit-court/grove-run.sh 'Amherst Grove.app' grove-repeat-spur spur
bash scripts/exit-court/grove-run.sh 'Amherst Grove.app' grove-repeat-trip film
node scripts/exit-court/check-film.mjs output/grove-repeat-trip output/grove-release-trip
bash scripts/pavement/replay.sh 'Amherst Grove.app' grove-repeat-wheels
```

The broader run uses `AMHERST_PREVIEW=grove AMHERST_GROVE_FILM=1 bash scripts/verify-pavement-player.sh grove-example --offscreen`. Check available storage for captures first. The [survey script](ground-survey.sh) and [atlas update](ground-refresh.mjs) take the previous candidate atlas as the reference for a repeatable, localized correction.
