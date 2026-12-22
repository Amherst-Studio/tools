# Amherst Schoolyard · Wildwood west approach

[Play on this Mac](../../Amherst%20Schoolyard.app) · [Watch the walk](../../output/field-final-route/walk.mp4) · [Classroom wing](../../output/field-final-pairs/field-shrubs.png) · [Driveway sign](../../output/field-final-pairs/field-posts.png) · [Entrance glass](../../output/field-final-pairs/field-entry.png)

From the map choose Wildwood Elementary and Go There. Press F to leave the car. Facing the four exterior doors, follow the brick wall to the right. At the red picnic tables the path forks toward the bicycle pad and the classroom wing. The side path ends against brick. A doorway there is unconfirmed.

## Where the geometry came from

- The [registered boundary](../wildwood/walk-west.json) uses SWALK 7330, a 2009 municipal bituminous walkway. The [builder](../wildwood/build-west.py) verifies 194 boundary points, seven axes and three shrub locations. The site transform is applied once. Measured surfaces and inferred joins have separate areas. The road graph and map scale are unchanged.
- In the [Wildwood control](../../output/field-release-checks/prior.json) the old mesh left 77.72 m² of the sampled 184.52 m² walkway without asphalt. In [Schoolyard](../../output/field-release-checks/coverage.json) 0.107 m² remains outside the asphalt, almost entirely at a concrete tie-in. The 190.66 m² modeled walk includes 5.85 m² for the estimated landing and 0.395 m² for the join. The fork and older path no longer overlap. The shared hall edge measures 1.98 m. These are projected areas from the packed geometry. The source does not establish the present-day surface condition.
- [Three original plantings](../wildwood/SHRUBS.md) use 17, 22 and 20 low lidar returns. Nine plant instances form the three shrubs. Species, seasonal colors and pruning are inferred. The frame, bicycle pad, picnic tables, poles and existing collision shapes stay in place.
- The [driveway sign study](SIGNS.md) separates the two exterior approaches from the parking lot crossings. Both assemblies use the 2011 plan dimensions. The inbound post moves clear of a branch. The estimated outbound design point lies on the model's pavement, so its post remains 4.68 m from that estimate. The drawings and photos do not prove what is installed today.
- The glass change applies to 46 non-classroom openings. It retains existing geometry, frame colors and the classroom material. The [glass check](../../output/field-release-analysis/glass.csv) measured horizontal brightness variation across the yellow door at 48.44 before and 8.58 after. The nearby classroom control had zero mean difference. The hall depth is illustrative. The doors remain closed.

## Road paint and distant surfaces

The thin parking stripes originally switched between bright and missing when their projected width fell below one pixel. [FieldLines](../../Unity/Assets/Amherst/FieldLines.cs) keeps the complete original source and verifies its packed geometry before substituting a filtered material for 60 rectangular 107 mm stripes. It falls back to the original if the geometry or material is unavailable. The two adjacent crossing rails, hatching and adjoining stroke 19855 remain opaque. This is local to Wildwood.

The 662 triangles representing 34.22 m² of paint become 1,084 triangles at runtime with transparent margins for filtering. Eight of 128 texture columns and 192 of 256 rows carry the stroke. Mip averages supply partial coverage. The material receives lighting, shadows and fog. Its support area costs additional transparent pixel work. Live GPU cost has not been isolated.

In [59 paired chase frames](../../output/field-release-analysis/motion.jsonl), the two cars' movement logs were identical with the treatment on and off. Across 8,527 successive comparisons on seven divider strokes, mean absolute change in stripe contrast fell from 11.201 to 3.881 on a 255-point scale, about 65%. Across 8,758 projected points, 77.3% cleared the 12-point visibility threshold before and 100% after. This measures a local daytime shimmer reduction. The [rain](../../output/field-final-school/wild-wet-stalls.png) and [mist](../../output/field-final-school/wild-mist-stalls.png) views check visibility in stills. Wet paint still fades at distance.

The [distant terrain update](../../output/field-audit/distant.json) used a native two-cell ground survey, 5,399 ground samples, 1,144 west asphalt triangles and 15 JPEG blocks. The asphalt pass excludes the bicycle slab's control joints. Nine material witnesses check the surface before and after compression. Outside the selected blocks the encoded coefficients were unchanged. The decoder changed 57 nearby fringe pixels by at most four levels. Original painted road data, wheel contact, building footprints and previous field geometry remain available in the Wildwood control.

## What the player did

The signed Apple Silicon player rendered these tests offscreen on Metal at 1920×1080 on the M1 Pro. Tests use a separate mode with save access disabled. The Mac screen was locked. The video is a fixed-step render without the HUD. It provides no interactive frame-rate measurement. The target remains 1920×1080 with a 30 fps floor and a preference for 60.

| Route or comparison | Result |
|---|---|
| [Recorded west walk](../../output/field-final-route/clip.json) | 884 consecutive frames over 78.94 m, 29.47 seconds. Peak vertical change 7.6 mm. Five blocked steps at the bike rack. Camera arm stayed at 3.12 m. |
| [Front entrance](../../output/field-final-film/run.txt) | 80.63 m over 1,485 steps, four door contacts, 20.8 mm peak vertical change |
| [Surveyed](../../output/field-final-surveyed/run.txt) and [return](../../output/field-final-surveyed-return/run.txt) | 805.78 and 805.77 m. The return includes rain. |
| [Historical](../../output/field-final-original/run.txt) and [return](../../output/field-final-original-return/run.txt) | 806.32 and 806.27 m. All fixed screenshot stations retained. |
| [Matching cameras](../../output/field-final-pairs/report.json) | 32 views with zero measured background displacement, ten exported pairs |
| [Pack and scope](../../output/field-release-checks/scope.json) | One of 32,700 world cells changed, at (0,2). All nine prior instances and nine solids in that cell retained. 23 streaming files checked. 56 binary and JSON resources compared against their actual signed payloads. |

The original school test still follows the original 80 points. The [surveyed version](school-route.mjs) changes seven intermediate points to follow the new pavement. The [two polylines](../../output/field-release-checks/route.json) diverge near the bend. Over that leg, the old trace spends 27.15 m outside the walk. The new trace remains at least 0.624 m inside its edge. Both traces exercise ordinary walking and collision checks, with the same 5 cm distance per step. The old diagnostic had used stale movement speeds. It now reads the speed directly from player code. This did not change normal walking speed or destinations.

The [89 retained views](../../output/field-reviewed/wildwood.json) cover 175 Cherry Lane, neighboring streets, individual homes and Village Park. Of these, 77 were pixel-identical to Wildwood. Twelve differed, with a maximum frame mean absolute RGB difference of 0.87 on a 255-point scale. View the [home from the street](../../output/field-final-175/driver.png) and the [garage](../../output/field-final-175/garage.png). The separate [keyboard drive](../../output/field-final-wheels/run.txt) covered 135.75 m, stopped under braking and returned 1,090 grounded samples out of 1,090. It uses a fixed timestep.

## What still needs work

The old west driveway lip obscures a stripe in the [reverse view](../../output/field-final-field/field-reverse.png). Eleven bars remain in this build. The [crossing audit](crossing/README.md) reproduces a 0.615 m² physical overlap with the sidewalk. The [proposed seven-bar geometry](crossing/target.json) follows the design and aerial observations. That proposal is a test target only. The replacement test correctly fails on Schoolyard. The landing, rails, stripe spacing, slopes and vehicle contact need to be reconciled together. The internal lot's sign legends are unresolved. No current legal compliance is claimed.

The avatar turns abruptly when backing away from the rack. The classroom wall is repetitive. The glass remains dark in shade, canopy bulbs look faceted, the tapered verge has a rough edge and the [telephoto ground test](../../output/field-final-ground/wood-seam-far.png) exposes a distant texture boundary. This release addresses a particular school approach. The town still needs property-by-property work, lighting and streaming review and an unlocked HUD benchmark.

## Reproduce from the project root

Use the local Apple Silicon Unity editor, Node 22.23.3, Python alignment environment, FFmpeg, liblz4 and the cached licensed survey inputs. Use fresh names and preserve the signed controls. The local source rollback point is `schoolyard-release-01`. The Wildwood historical comparator runs with its own source version. The Schoolyard checker deliberately allows only the reviewed movement-speed extraction and test caller change in the protected player files.

```sh
set -e
app='Amherst Schoolyard.app'
key="yard-$(date -u +%Y%m%d%H%M%S)"
bash scripts/field/check.sh "output/$key-pack" "$app"
npm run check:properties
npm run check:streets
npm run check:map
PARK_PLAYER="$app" npm run check:park -- "output/park-$key"
for mode in field posts extras bikes route lines plain school classroom ground walk surveyed surveyed-return original original-return 175 street houses
do
    suffix=$mode
    if [ "$mode" = walk ]; then suffix=film; fi
    bash scripts/field/run.sh "$app" "$key-$suffix" "$mode"
done
python3 scripts/field/encode.py "output/$key-route" --verify output/field-trial-west/field-walk.csv
bash scripts/exit-court/grove-run.sh "$app" "$key-grove" main
bash scripts/pavement/replay.sh "$app" "$key-wheels"
bash scripts/field/review.sh "$key" "output/$key-review"
```

Rebuild only in an isolated working copy with matching inputs. The [school generation notes](../wildwood/README.md) describe the source order. Recreate the small line asset with `prepare.py --emit NEW_FILE`, compare it to the checked source and keep both halves of Places intact. The editor prepares the lit brush and material during a build. Use `bash scripts/next-court/build.sh NEW_NAME` for a fresh signed player. To reproduce the west terrain change, run `bash scripts/wildwood/ground-survey.sh "$app" NEW_SURVEY west` and `node scripts/wildwood/ground-refresh.mjs --west NEW_SURVEY NEW_ATLAS`. The compressor always uses the pinned Wildwood image as its original.

The survey, path geometry, planted lots, signs, glass, thin paint, movement trace, source preservation and visual review were separate assignments. One integrator ran the Unity builds and native captures sequentially.
