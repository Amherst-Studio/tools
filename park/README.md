# Village Park

[Play on Mac](../../Amherst%20Village%20Park.app) · [Compare full frames](../../output/park-report/compare.jpg) · [Source ledger](SOURCES.md)

On the map, search for **Village Park** and select **Go There**. The car faces north on East Pleasant Street. The pull-off on the left is for southbound buses. On the right, just past the street-name sign, the entrance to 497 leads through the trees toward the apartments. A dark paved path follows its south side. Stop and press **F** to explore on foot.

## What changed

The two staggered pull-offs follow the local plan and 2025 imagery. Both have new tapers, curb returns, walk connections, boarding slabs and route signs. The entrance and main crossing are marked separately with seven and nine bars. The openings have 43 broken edge marks in four runs. The lamp and the 497 street sign stand behind the curb. The work keeps the existing main road centerline and double yellow marking.

The entrance gained a tapered parking strip, 13 pale dividers, six parked cars and a yellow band. Fifteen crosswise repairs and two lengthwise repairs use existing surface textures. The repairs and band have no artificial height. The south walk meets the concrete ramp at grade and follows the two measured edges. The streetscape retains the woodland and building records.

## Confidence and remaining differences

The [records](SOURCES.md) support the general geometry. Shadows obscure part of the entrance. Two comparison sections differ from the interpreted aerial edge by 25 cm and 7 cm. At the shaded east return the curb mesh differs by up to 65 cm. A separate test along the opening found the coarser half-metre pavement raster differed by up to 1.12 m from the interpreted edge. That limit combines the taper uncertainty and the pixel grid. Stall positions combine the older town marks with the visible portions of the 2025 lines. The cars are illustrative and fitted to the inferred bays. Repairs, vertical transitions, sign artwork and pole locations are estimates.

Homeward’s generic red ramp strips were replaced by neutral lowered ramps. The aerial cannot resolve tactile treatment or confirm every sign. The revision does not certify current regulatory details. Small pale flecks remain at the driveway beyond the parked cars. The first apartment building in the [current road view](../../output/park-court-control/roadside.png) is still represented by a flat-roofed brick shop. The current collision polygon also overlaps three recorded private entry paths. This building needs an individual replacement. See the [site evidence](SOURCES.md#building-reference-for-future-work).

## Native acceptance

[Gameplay clip on Cherry Lane](../../output/park-final-film/cherry.mp4) · [Northbound at 78 m](../../output/park-final-north/drive-78.png) · [Southbound at 72 m](../../output/park-final-south/drive-72.png) · [PVTA stop 0054](../../output/park-final-boarding/pvta-0054.png)

The signed Apple Silicon player passed the 52 existing map checks, property and street tests, the Village Park tests and the offscreen suite. That suite includes 271 nonblank 1080p captures, three adults, six driver and car combinations, 12 gait checks and two short vehicle tests. The 415-frame Cherry Lane clip was captured separately.

| Check | Observation |
| --- | --- |
| [Recorded drives](../../output/park-report/replay-match.json) | 869 northbound and 871 southbound updates matched the baseline controls, position, heading, speed and road clearance at recorded precision. |
| [Northbound](../../output/park-final-north/run.txt) and [southbound](../../output/park-final-south/run.txt) | The standard driving controller covered 141.70 m and 141.54 m. Both tests braked to a stop. At least three tires made contact on 829 of 829 moving updates in each direction. |
| [Pedestrian contact](../../output/park-final-north/run.txt) | 6,382 native geometry and obstacle probes on the walk, platforms and crossings. These use player queries along sampled paths. |
| [Guidance](../../output/park-final-north/run.txt) | Sampled both car shapes in both directions. The closest eastbound gap to the conservative parked envelope was 9.4 cm for the GT and 13.4 cm for the coupe. The active collision box cleared by 47.7 cm. |
| [Scope audit](../../output/park-verified/check-scope.json) | Three of 32,700 world cells and three of 3,596 paint cells changed. No changes to the building or existing collision records. All 33 grade adjustments were outside the sampled through surfaces. |
| [Lane and parking](../../output/park-verified/check-pavement-edges.log) | The historic class width overlaps 251 grass texels on the divider. Checking both measured edges found 5,192 road samples, 743 parking samples and 299 divider samples in the expected material. |
| [Map match](../../output/park-verified/check-village.json) | Main and side crossings, both pull-offs and the relocated stops passed the packed geometry checks. |

The player rendered these views at 1920 × 1080 using Metal. The 60 Hz fixed simulation step is used for matching motions. It cannot establish the presented frame rate or GPU headroom. The foreground performance target is 30 fps or better at native 1080p. This run took place with a locked display.

## Reproduction

The commands below are for the archived Village Park source and its matching player. For the current checkout, use the [Courtyard checks](../court/README.md).

Run from the project root. The scope check uses the frozen Homeward source in `.source-versions/homeward-release-01`. It requires the local Python environment with Shapely and NumPy. The paint fixtures contain the two original tile slices and the isolated before and after paint geometry. The terrain pins let the ordinary scenery tests verify every historical texel after checking the approved local changes.

```sh
npm run check:map
npm run check:properties
npm run check:streets
PARK_PLAYER="Amherst Village Park.app" npm run check:park
AMHERST_PREVIEW=park scripts/check-pavement-player.sh
AMHERST_PREVIEW=park scripts/verify-pavement-player.sh "park-run-$(date -u +%s)" --offscreen
```

For a focused repeat of the driving and foot-contact checks, run `scripts/park/drive.sh "Amherst Village Park.app" "park-ride-$(date -u +%s)"`. Run only one native test at a time. The separate foreground player checks use `scripts/verify-window.sh` with the park profile and an unlocked display.
