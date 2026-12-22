# Courtyard at 497

[Mac player](../../Amherst%20Courtyard.app) · [Walk from the car](../../output/court-take2-front/walk.mp4) · [Same-camera comparison](../../output/court-report/compare.jpg) · [Sources](../../src/court/sources.md)

Press **M**, type **Courtyard** in the search field, press **Return** and choose **Go There**. The car arrives on the access road. **F** steps out. Cross toward the fork past the parked cars. Follow the asphalt beside the blue building. Continue along the east side for the three entrances, or walk around the end to see the four timber decks. The doors are exterior details.

## What the evidence supports

- [The 2025 aerial and town geometry](../../output/park-property/registered.png) show a stepped roofline. The prior brick store crossed three entrance centerlines by 1.76, 1.24 and 1.51 m. The [packed comparison](../../output/park-courtyard-verified/check-court.json) checks the old record, all 26 wall corners, five roof sections, original painted surfaces and all other cells against the frozen Village Park release.
- Town structure 3531 uses its original address anchor. The new near and distant roofs project to 250.58 m² and match at 553 height checks on each mesh. The actual building may have changed since the survey. The [2007 exterior approval](https://www.amherstma.gov/ArchiveCenter/ViewFile/Item/843#page=7) informed the colors. Window positions, door styles, stairs, downspouts, wall finish and exact heights of lamps are estimates.
- [SWALK 1733](../../src/court/approach.json) joins both branches of path 640. The ground mask removes obsolete tan coloring next to the new asphalt while retaining the existing service road. A short change of texture is visible at the join. The geometry is clipped at this courtyard. Paths through the rest of the complex still need work.
- Only world cell (0, −4) changed out of 32,700. The 4,717 triangles already present there are retained. One generic store instance and its distant counterpart were removed. The [tree check](../../output/park-courtyard-verified/check-stand.log) verifies that suppressing the tree at deck 3857 preserves the subsequent random choices. One nearby mature tree keeps its trunk position and turns its crown away from the roof.

## What was tested

- The [native player log](../../output/court-take2-front/run.txt) records 523 walking probes at the three doors and four decks, rail and collision tests, near → far → near visibility, and arrival on drive 574. The character leaves the vehicle and walks to the first step. The separate contact tests cover the full approaches. The heel can overhang a tread slightly.
- A neighboring house owned by the next cell extends across the path of the third-person camera. The old camera clipped through its window. The new camera uses the extents of attached geometry across tile borders. The [fixed-step clip](../../output/court-take2-front/walk.mp4) includes the previously obstructed turn. The exit is a direct cut.
- The service drive test checks the guided path every 2 cm or less through the bend in both directions and to a custom stop. The line moves up to 65 cm around wall 1110. Minimum clearance of the conservative tire envelope is 19.6 cm. The map marker and the recorded road stay put. Nine coarse grass sample centers beneath detailed paving now use the surface under the tire.
- [Close](../../output/court-take2-detail/lod-east-near.png) and [distant](../../output/court-take2-detail/lod-east-far.png) views examine the same roof. [Edge alignment](../../output/court-report/roof-after.json) and [brightness](../../output/court-report/roof-colors.json) are diagnostics for these settled cameras. They cannot rule out streaming hitches. [Dusk](../../output/court-take2-front/evening.png), [mist](../../output/court-take2-front/mist.png) and [rain](../../output/court-take2-front/rain.png) use the game's weather controls.
- Capture uses the native Apple Silicon player, Metal and a 1920 × 1080 render target. A 30 Hz capture clock determines the video length. A foreground HUD drive is needed to measure the 30 fps performance target.

## Continuity with the earlier player

[The comparison](../../output/court-report/continuity.json) checks 169 pairs of rendered views on Cherry Lane, neighboring streets, at the schools, downtown and on East Pleasant Street. The input files were identical across both releases. All 869 northbound updates and 871 southbound updates matched on position, yaw, speed and distance from the road edge. These are simulated keyboard drives under the same fixed clock. Run `node scripts/court/continuity.mjs` after the full replay suite to repeat the comparison.

## Reproduce from the project root

Use a new run name. The checks need the source snapshots for Homeward and Village Park, the project Python environment, Node and the matching installed app. The video step uses ffmpeg.

```sh
npm run check:map
npm run check:properties
npm run check:streets
PARK_PLAYER="Amherst Courtyard.app" npm run check:park
AMHERST_PREVIEW=court scripts/check-pavement-player.sh
run="courtyard-$(date -u +%s)"
AMHERST_PREVIEW=court AMHERST_COURT_FILM=1 scripts/verify-pavement-player.sh "$run" --offscreen
bash scripts/court/film.sh "$run"
node scripts/court/roof-scan.mjs "$run-detail"
node scripts/court/roof-color.mjs "$run-detail"
```

The production bake calls [architecture.mjs](../architecture.mjs), [storefront-shells.mjs](../storefront-shells.mjs) and [public-walks.mjs](../public-walks.mjs). It reads [per-property source data](../../src/court). The [next-building study](../next-court/3528/README.md) and [estate survey](../next-court/estate.md) are separate from this release. Eleven additional residential buildings in this complex still have generic storefronts.
