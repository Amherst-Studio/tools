# Cherry Lane in Amherst Pavement

[Play on this Mac](../../Amherst%20Pavement.app) · [Watch 13.8 seconds](../../output/pavement-film/cherry.mp4) · [Compare the same two viewpoints](../../output/pavement-report/compare.jpg)

These are captures from the signed Apple Silicon game running on the M1 Pro. They use the game's 1920 × 1080 offscreen camera. The film's 30 Hz step controls the replay clock. A locked display prevented the foreground test from completing, so no new HUD frame rate is reported. The target remains a sustained 30 fps or better at native 1080p.

## What changed on the road

- The [south entrance](../../output/pavement-street/loop-plan.png) of the Cherry Lane loop gains about 33.2 m² of pavement. The [16.88 m curb](../../output/pavement-walk/sunset-turn.png) follows town ROAD feature 5 in its middle. The end transitions are estimates, up to 1.18 m away from the historical outline. This preserves the registered centerline and the adjacent driveway. All [159 affected half-metre pixels](south-texels.json) lie inside that curve or the 10 cm material overlap under its curb. All 10,920 [wheel-path samples](../../output/pavement-report/south.log) passed.
- Seven [bituminous connections](../../output/pavement-street/spur-return-2445.png) taper from 31 to 7 mm above grade. Two curved [granite edges](../../output/pavement-street/east-drop.png) drop to meet the walk. The source walk polygons remain separate. The [verge check](../../output/pavement-report/verges.json) covers 305 bends, 68 grates and 97,208 samples along the road edge. The [Weaver Circle street names](../../output/pavement-street/weaver-name.png) are now on the side indicated by 2009 sign point 3938, shifted 50 cm to clear ground obstacles. The town point does not establish its original lettering or a traffic control.
- At one [sidewalk station](../../output/pavement-street/west-grade-2434.png) near home, the drop across 1.49 m went from 249 mm to 153 mm. Five local terrain changes stayed clear of all [319,059 sampled road and curb points](../../output/pavement-report/grade.log). Some sidewalk slopes are still steep. The nearby bank steepened locally, and the crease by the driveway is still visible. The north side beside driveway 1094 needs a better transition. The [rain view](../../output/pavement-walk/wet-turn.png) still shows flat shading on parts of the sidewalk.
- All nine loop driveways now participate in the field used to exclude vegetation. The [74-driveway test](../../output/pavement-report/drive.json) passed. Seven hidden orchard trunks no longer leave invisible barriers in tile 4,−8. The [native test](../../output/pavement-street/run.txt) retained 69 visible tree contacts there, including an independent check of the nearby surveyed trunk.

## Home-by-home review

The [nine authored loop properties](property-check.md) and [66 neighboring properties](../../output/pavement-report/neighbors.json) each have an individual comparison. At **175 Cherry Lane** the existing structure, entry and 12 colliders are intact. The only changes to that packet were six fallen leaves following the ground. The home remains a reconstruction. An independent review of the current model suggests the garage wing is too narrow. At **174 Cherry Lane**, gutter and drain trim changed at the projecting bay. The [comparison](../../output/pavement-report/properties-compared.json) accounts for the changed triangles including the new curb.

The 66 neighbors retained 299,641 property faces, 220 collision boxes, their private walks, and 3,520 distant roof and wall triangles. Emily Lane structure 3676 retained the angled garage in record 116676_906062. These checks establish continuity with Daybreak. They cannot establish current facade colors, exact window positions, landscaping or unseen sides. Publicly viewable photos do not automatically come with reuse rights. No street-view images or copyrighted game assets were used as textures or geometry.

## Player verification

| Check | Result |
| --- | --- |
| [Street, steps and collision](../../output/pavement-walk/run.txt) | 315 landing samples, 576 wheel surface checks, 22 public walk sections, 1,898 private steps and 22 solid parked cars |
| [Scripted keyboard drive](../../output/pavement-wheels/run.txt) | 135.75 m from home, 0.75 m maximum deviation from the test line, brake and held stop, at least three wheels grounded on 1,090 of 1,090 moving updates |
| [Characters and cars](../../output/pavement-cast/review/coverage.json) | Three adults, two cars, six pairings, twelve gait checks and two vehicle tests |
| [Motion](../../output/pavement-film/review/film.json) | 415 frames. The central image check found no large flashes. Local flicker elsewhere is still possible. |
| [Packaged resources](../../output/pavement-report/verified-bundle.json) | Read back the Unity bundle and compared the tile and selected binary assets to their local sources |

The new [steering test](../../Unity/Assets/Amherst/ManualDriveCheck.cs) sends key states through normal input, PhysX wheels, steering and brakes. It has a 137 m target. It does not cover a full trip or a person driving. The 1.42 km return trip uses guided driving. Keep their timings separate.

## Reproducing this version

From the repository root, with the existing packages, Unity 6000.7.0f1, Node 22 and local GIS environment, run the following checks on matching source and player versions.

```sh
npm run check:map
npm run check:properties
npm run check:streets
scripts/check-pavement-player.sh
scripts/verify-pavement-player.sh "pavement-review-$(date -u +%Y%m%dT%H%M%SZ)" --offscreen
```

The full verification script without `--offscreen` also requires an unlocked display for the HUD, keyboard and guided drives. Never benchmark while another player is running. For only the focused keyboard test, use `AMHERST_PREVIEW=pavement scripts/verify-window.sh "keyboard-$(date -u +%Y%m%dT%H%M%SZ)" -manualRide`.

`python3 scripts/source-snapshot.py verify pavement-release-01` checks the local version against its manifest. `compare` lists differences from live files. To take a new snapshot before editing, use `save` with a fresh label. Snapshots retain the project sources, packaged inputs, Unity assets, packages, settings and native base data on local APFS. They omit the Unity Library, saves, player bundles, installed dependencies, remote archives, GIS scratch data and captures. A matching Unity editor and the original local inputs for the GIS checks are separate dependencies. The source snapshot is local and is not an off-device backup.

## Next review

Keep the first priority on the exact garage, entrance, walk, grade and sight lines at home. Compare current and proposed detail at the same driver and walking cameras, and verify silhouettes at distance. On the school trip, examine both Village Park bus bays and the crossing against the [town project](https://www.amherstma.gov/DocumentCenter/View/43857/4d-Acquisition-of-Easements---Multiple-Wayspdf?bidId=#page=5) and [2025 MassGIS imagery](https://www.mass.gov/info-details/massgis-data-2025-aerial-imagery). The current player still has a shortened crossing there. Hold major driving retuning until the roads have passed inspection.
