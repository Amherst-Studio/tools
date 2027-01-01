# Brookside · The Long Way Home

[Play Amherst LindenBrookside on Mac](../../../Amherst%20LindenBrookside.app) · [Cherry Lane](../../../output/brookside-release-cherry/drive-57.png) · [South Beach](../../../output/brookside-release-pond/skip-follow.png) · [Wildwood](../../../output/brookside-release-ramp/ramp-in-approach.png)

Close other Amherst players first with **⌘Q**. The releases share local progress. Use **M → Puffer’s Pond → Go There** to start from State Street. A map jump updates the saved location. Stop, press **F**, and walk to the sand. Face the water. Press **U** to aim, then **U** again when the marker crosses green. Try for five skips on each beach. **J** shows both records. Search for **North Beach** to reach the Mill Street side. **P** takes a postcard for the separate trip.

Use **WASD** to walk or drive. **Shift** runs, **C** changes the camera, **T** changes the time, and **Y** changes the weather. At a stop use **B** for the other car, **K** for paint, **N** for another adult and **Tab** to inspect the car.

## What changed in the native game

The team made two signed builds. In the first, the stone appeared over the jacket cuff, the GT brake calipers were too dark and traffic still changed speed through bends. The second build, Brookside, includes the corrections. All the pictures below are actual player captures.

| Area | What changed | What the tests show |
| --- | --- | --- |
| Characters | The throw uses the spine, arm, hand and finger joints. Stair posture responds to grade on the measured 7741 staircase. | The [stone](../../../output/brookside-release-pond/skip-throw.png) left the fingers within one pixel of their projection. The wrist moved 78.4 cm. All 334 contact and framing samples passed on the two tested walks. The [descent](../../../output/brookside-release-stairs/hawthorn-sole-085.png) now includes a downward glance. Faces still look stiff. |
| Cars | Both cars have fixed calipers independent of rotating discs. The [coupe](../../../output/brookside-release-cast/wheel-coupe.png) uses a fitted adaptation of the [GT](../../../output/brookside-release-cast/wheel-gt.png) mesh. The enamel responds to scene lighting. | Three adults, two cars, six combinations, 12 gait tests, two drives and 320 brake assembly samples passed. The front close-ups leave the GT rear clearance less certain. |
| Braking | Each wheel uses contact speed, grip and normal load to adjust brake pressure. The handbrake and reverse timing are unchanged. | With the same 7.64 m/s entry the scripted stop fell from 2.852 m to 2.604 m. Every tire kept turning while braking above 1 m/s. The slow stop still locks both fronts for one update at 0.709 m/s just before the hold. |
| Traffic | Cars slow ahead of the queue and follow the length of their actual lane through bends and same-street joins. | [Pine Street](../../../output/brookside-release-traffic/linden-east.png) peak single-update changes in movement direction fell from 15.66° and 20.18° to 1.94° and 2.17°. At [Eastman](../../../output/brookside-release-traffic/eastman-queue.png) the following car first braked at 33.44 m, held on red and went through on green. One Pine view shows faint ghosting. See [motion limits](LANE.md). |
| Puffer’s Pond | The active camera, beach and both current bests drive the prompts. A retry can no longer move the displayed best backward. | The player walked around the car, followed the South Beach trail, threw in both camera modes and retried. The test placed the player on the north shore for the second score. [Journal](../../../output/brookside-release-pond/skip-complete.png) shows South 5, North 7. [Save key checks](PERSISTENCE.md) passed. Test mode bypassed the user's saves, so persistence across restarts remains unverified. |

## Roads and homes

The high school approach now has the two visible fragments of a worn [transverse strip](../../../output/brookside-release-school/brook-school-south.png). The existing grade and controls stay fixed. The 2025 MassGIS image shows a gap in the strip. Width, edge wear and pigment are estimates. The [seam diagnosis](research/SEAM.md) records a change in asphalt appearance across the tile edge, present in the earlier images too.

The middle school bus loop gains three town paint outlines, 20246–20248. Compare the [earlier fork](../../../output/brook-release-middle/middle-fork.png), [current fork](../../../output/brookside-release-middle/middle-fork.png) and [wet return](../../../output/brookside-release-mist/middle-return.png). A common translation registers the survey to the 2025 image. [Registration evidence](middle/evidence.json) includes the source geometry. Ten high school and twelve middle school comparisons passed. Wet runs use wet surfaces with rain set to zero. The tests establish these markings at the sampled sites. Other approaches still need location-specific review.

The 4591 garden retains its source faces and adds solid centers to distant flower heads. The entrance remains visible across the detail change but three strict color-change checks still fail. Another house, [town feature 4579](research/4579/return/README.md), needs a coordinated porch and garage correction. Its wall encroaches about 95 cm into walk 3999. The diagram and proposed planting correction are offline studies. The game keeps the previous geometry. Feature numbers here identify town records, not addresses.

## Performance

The M1 Pro rendered at 1920 × 1080 using HDRP on Metal. The two offscreen Eastbank passes used fixed 60 Hz input and physics, with the HUD hidden. The previously opened Hawthorn player was asleep in the background. The 3,254 updates had 3,254 positive GPU readings. The separate pre-drive settling peaks were 38.11 and 48.68 ms.

| Pass | Wall time p95 / maximum | GPU p95 / maximum | Updates above 33.33 ms |
| --- | --- | --- | --- |
| First | 13.08 / 35.58 ms | 13.25 / 25.41 ms | 1 of 1,627 |
| Warm | 12.96 / 34.56 ms | 13.15 / 20.45 ms | 1 of 1,627 |

The slowest updates spent 0.091 and 0.030 ms in streaming. Neither showed a garbage collection. One delay occurred during camera rendering and the other before the next input. The traces do not establish their causes. Terrain detail promotions were followed by repeatable GPU work, especially in the first Brook build. The [canopy experiment](research/terrain/canopy.patch) and [crawl braking experiment](research/brake/impulse.patch) are unshipped. Both require a new native comparison.

## Reproduce and verify

Use the game root, Node 22, installed npm dependencies and the existing alignment Python environment. No commands below install packages. The normal release check reads the existing 16 runs, 150 images, historic controls and the signed apps. The other checks retain the stricter tests and their failures.

```sh
npm run check:brook
npm run check:brook:timing
npm run check:brook:garden
npm run check:brook:posture
node scripts/field/brook/posture.mjs output/brookside-release-stairs LindenBrookside --idle
python3 -IB scripts/field/brook/research/brake/check.py output/brookside-release-detail output/brookside-release-crawl
```

The timed runs each missed the strict budget once. The garden failed the mean image change limit on two of three regions and their aggregate. Exact stair equality failed on startup shoe height. The separate idle diagnostic measured up to 0.022 pixel in the projected shoe and 0.03 mm of sole change at startup. All other recorded fields matched. The last command flags the brief front-wheel lock during the slower stop.

### Source versions

* `.source-versions/linden-brook-01` contains the first signed build's 2,458 inputs. The approved change set against LindenPond contains 13 C# files and two generated metadata files. The [first overlay](first/) keeps the first-release variants. The builder takes the shared files from the [side overlay](side/) and checks the complete staged change set against [first.json](first.json).
* `.source-versions/linden-brook-02` contains Brookside's 2,490 inputs. The 17 C# files under [side](side/) plus three metadata files form the full change set against LindenPond. The 72 embedded assets, 23 streams, 32,700 cells and UnityFS archive matched. The [asset credits](../../../CREDITS.md) still apply. Eric Chadwick and Darmstadt Graphics Group's CC BY 4.0 Car Concept supplies the caliper mesh, reshaped for the coupe and given a new finish.
* The editor tree returns to Gables after each build. Use the frozen project for a release inspection. The local source version `brook-tools-01` holds the restored tree, test tools and notes. No Git remote is involved.

For a separate build with a fresh name, run the following one at a time. The build helper checks the working tree, temporarily applies the release overlay to the editor project and verifies restoration. It requires a closed Unity editor and the local Gables and LindenPond source versions. The capture helper opens the player behind the active app, uses an isolated test mode and refuses existing output names.

```sh
c=scripts/field/brook
python3 -IB scripts/field/linden/build.py "$c/side" LindenBrookTrial linden-brook-trial-01 --brook
bash "$c/capture.sh" LindenBrookTrial trial-pond pond
```

Keep experiments under `research/` apart from the overlay. The launch command for a new test is optional. The installed game is ready to open directly.
