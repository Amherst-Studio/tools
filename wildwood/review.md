# Wildwood native camera checks

Start from the repository root. The [14 fixed views](views.csv) include six driver positions, six standing positions and two elevated plans. [The control hashes](before.json) identify the exact camera file and 14 original 1920 × 1080 PNGs from Amherst Grove. Keep GableTour output in its own directory. The older WildwoodViews test reuses two frame names with different cameras.

## Reproduce the control checks

```sh
node scripts/wildwood/pairs.mjs --inspect --baseline
node scripts/wildwood/check-legacy-bus.mjs --before .source-versions/grove-release-01/Unity/Assets/StreamingAssets/Amherst
```

The [original player](../../output/wildwood-before-grove/run.txt) has a yellow bus angled across the return lane in the [driver view](../../output/wildwood-before-grove/wild-return.png) and [plan](../../output/wildwood-before-grove/wild-plan.png). This is static scenery. The image alone cannot establish a physics collision.

The [native assembly filter](legacy-bus.mjs) accepts only the exact original fixed layer in cell (0,1). It verifies 1,012 triangles and the SHA-256 of all positions and colors before removal. A changed coordinate, altered color, added triangle or shortened layer stops the check. The mesh occupies east 124.120–135.022 m, height 4.945–8.245 m and south 216.678–222.935 m.

The [offline check](check-legacy-bus.mjs) regenerates both the browser and base versions in memory and checks that each matches the stored source. In control mode it also reproduces the Grove assembly and removes only the first 1,012 of 15,013 fixed triangles. The remaining 14,001 triangles retained their original 1,008,072 bytes in the replay. The later school improvements can add new geometry to that tile. The revised player test checks every face for surviving legacy positions and colors, regardless of their order.

## Compare a new player

Run the first command after preparing the new game world. Run the rest after native capture. The examples use `output/wildwood-final-views` as the input directory. Substitute the actual capture path and choose a fresh output directory for the paired images.

```sh
node scripts/wildwood/check-legacy-bus.mjs
node scripts/wildwood/check-legacy-bus.mjs "Amherst Wildwood.app/Contents/Resources/Data/StreamingAssets/Amherst"
node scripts/wildwood/pairs.mjs --inspect output/wildwood-final-views
node scripts/wildwood/pairs.mjs output/wildwood-final-pairs output/wildwood-final-views
```

The [comparator](pairs.mjs) requires `Amherst Wildwood.app` in the player log for release images. Append `--candidate` to a comparison command for an intermediate player with a different name. It uses the actual app name and labels that run as a trial. Signature verification and timing are separate build checks.

In read-only mode `--inspect` prints the measurements. The last command also writes `report.json` and five pairs. Labels are outside the two full-size panels. Each finished PNG is decoded and checked against both original images. When native lens records are present, all 12 low poses must report camera clearance, matching coordinates, terrain-relative heights and field of view. The two elevated poses are exempt. A report of zero lens records means the native clearance checks were unavailable. Five static background patches provide a separate registration check within two pixels on each axis. Investigate nonzero offsets visually.

## Review the frames

| Grove control | What to look for in the new player |
| --- | --- |
| [Arrival](../../output/wildwood-before-grove/wild-arrival.png) and [drop-off](../../output/wildwood-before-grove/wild-dropoff.png) | The original entrance wall, drive and sign should stay aligned. Check parking clearance from driver height. |
| [Flagpole](../../output/wildwood-before-grove/wild-flag.png), [link](../../output/wildwood-before-grove/wild-link.png) and [crossing](../../output/wildwood-before-grove/wild-crossing.png) | In Grove the crossing ends in grass and generic bars overlap the campus paint. Verify a continuous paved link through 7386, open passages beside the pole and clear transitions at both ends. |
| [West head](../../output/wildwood-before-grove/wild-west.png), [bend](../../output/wildwood-before-grove/wild-bend.png) and [east head](../../output/wildwood-before-grove/wild-east.png) | Inspect the curve of the raised curb, parking dividers, shoulders and tree contacts on both ends. |
| [Bays](../../output/wildwood-before-grove/wild-bays.png), [school side](../../output/wildwood-before-grove/wild-schoolside.png), [outer stalls](../../output/wildwood-before-grove/wild-outside.png) and [return lane](../../output/wildwood-before-grove/wild-return.png) | Locate all six cars relative to their divider lines. Check tire contact, empty hatching, through clearance and removal of the old bus. |
| [Full plan](../../output/wildwood-before-grove/wild-plan.png) and [west island](../../output/wildwood-before-grove/wild-island.png) | Compare the two planted ends, crossing geometry, pavement edges, painted symbols and relationship to the school. |

The Grove controls yield 40,069 yellow samples in the old bus region of wild-return, 15,115 green samples in the future walking surface in wild-island and 858 green samples on the edge of the eastern head in wild-plan. These color counts are useful diagnostics. They can also change with lighting, shadows and vegetation. Review the frames and packed geometry before interpreting the counts. Survey date, calibration and uncertainties are covered in the [site notes](README.md) and [flagpole study](FLAG.md).
