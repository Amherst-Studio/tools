# Westgate · Wildwood Elementary west driveway

[Play the signed Mac build](../../../Amherst%20Westgate.app) · [Watch the crossing](../../../output/westgate-film/walk.mp4) · [Driver view](../../../output/westgate-drive/ramp-out-sign.png) · [Compare overhead](../../../output/westgate-pairs/ramp-plan.png) · [Compare at the west ramp](../../../output/westgate-pairs/ramp-west-toe.png)

Use **M → Wildwood Elementary → Go There**. Leave the car with **F**. From the entrance facing the colored doors, turn right. Follow the windows to the racks and picnic tables and take the path between the shrubs toward the driveway. The [older Schoolyard release](../README.md) is the control for this work.

## What changed

The [school driveway](../../../src/wildwood-drive-registration.json) keeps its connections. Three native points moved onto the school approach. At the crossing the road is 8.5344 m wide, between nominal 9.144 m approaches. Its south bend follows [evidence from the town, laser and aerial surveys](evidence/bend-observations.json). Both lanes, the [crossing](target.json), two signs and both paths now use the same alignment. Ground materials preserve the wear tint of the street. Weather, car handling and building data were left alone.

The paint has seven bars, two rails, two chevrons and four advance strips. The west sidewalk used to hide part of the first stripe. The new concrete tapers, [two warning plates](WARNING.md) and the retained west and east walks now meet at their own heights. The 690 metal bumps are visual details. Foot placement uses the concrete underneath.

The [grade study](evidence/NOTES.md) found a 75.8 mm median rise among 78 ground returns in the 2015 lidar. The model uses a three-inch design rise sampled on the existing 3 m grid. Ten values change in the shared terrain. The grid softens the approaches. The sharpest local face at the west asphalt join reaches 13.2% grade. The modeled finish, advance-strip placement and [post positions](../SIGNS.md) remain estimates. The 2009 basemap, 2011 plans, 2015 lidar and 2025 aerial represent different years. They cannot establish today's installation or legal compliance.

## Native acceptance

- [Native captures of the crossing and route](../../../output/westgate-check/images.json) include fixed cameras, both moving approaches and a walk in each direction. The direct comparison uses 15 matched views. One control camera was obscured by a tree and is excluded. Eleven use stationary background details and four examine paint at different distances. All 20 interior scanlines resolve seven bars. The extreme telephoto far view samples lower in the frame because the distant terrain is lowered 0.54 m. Close objects and signs lose detail in that distant tier.
- [Walk](../../../output/westgate-film/clip.json) covers 14.344 m each way in 530 total samples. The peak vertical step measured 12.29 mm. The recording contains all 265 eastbound frames, 8.83 seconds at 30 Hz. [Visible paint](../../../output/westgate-check/visible.json) is checked outside the character silhouette. Some edges between grass and pavement are still blocky.
- [Driving](../../../output/westgate-drive/run.txt) uses the actual steering and wheel controller in opposite directions. All 1,384 moving contacts stayed on pavement, with a 75.6–85.3 mm rise across the eight tire paths. These are scripted inputs. The [bend check](../../../output/westgate-check/sides.json) separately tests 2,516 ground samples and 1,952 static body placements. The earlier Crosswalk control had 22 interior grass samples. Fitting both edges changed 30 samples and eliminated all 22 misses.
- [Packed scope](../../../output/westgate-check/scope.json) preserves the other 32,698 cells byte for byte. The two changed cells retain all pre-existing buildings. The [distant texture check](../../../output/westgate-check/atlas.json) covers a 48 × 64 pixel patch and verifies the encoded blocks outside it.
- The 806 m school approach passed both ways. The 80.6 m entrance walk reached all four doors. The separate lot test drove both cars. See [175 Cherry Lane](../../../output/westgate-field-175/driver.png), [the school in rain](../../../output/westgate-field-school/wild-rain.png) and [the Cherry steering and braking replay](../../../output/westgate-wheels/run.txt). All captures use the native Metal player at 1920 × 1080 on a fixed step. They do not establish a foreground HUD frame rate or rule out flashes elsewhere.

## Reproduction

From the project root, with the local source snapshots, cached measurements, alignment environment, Apple Silicon Unity player, Node 22, jpeg-turbo and project dependencies present, run the following checks.

```sh
bash scripts/field/crossing/check.sh
npm run check:map
npm run check:streets
npm run check:properties
PARK_PLAYER='Amherst Westgate.app' npm run check:park -- "output/park-westgate-$(date -u +%Y%m%dT%H%M%SZ)"
```

The release check expects the retained native survey in `.cache/ramp-run/ground-5`. To regenerate the survey and capture suite without touching an existing run, choose an unused key and run each player in sequence.

```sh
set -eu
app='Amherst Westgate.app'
key="westgate-$(date -u +%Y%m%dT%H%M%SZ)"
d=scripts/field/crossing
bash scripts/wildwood/ground-survey.sh "$app" "output/$key-ground" west
for k in drive views walk supplement film
do
  bash "$d/run.sh" "$app" "$key-$k" "$k"
done
python3 -B "$d/encode.py" "output/$key-film" --verify "output/$key-walk"
bash "$d/check.sh" "$app" "$key" "output/$key-ground"
```

The [Strong Street junction](../strong/EVIDENCE.md) is a separate crossing. Westgate still shows a second stop line there. Its source study is ready for the next pass.

## Historical control

In Schoolyard, [the opposite bank](../../../output/field-final-field/field-reverse.png) has a dark line at x959–1027. The western sidewalk in cell 0,2 overlaps 0.615241 m² of paint. Slot −28 faces 103–106 and skirt faces 115–118 project across the first white stripe. The unjittered depth comparison places geometry before the paint at 227 of 245 sampled paint pixel centers in that crop. Material response and anti-aliasing are outside this estimate.

The [2009 town records](https://www.arcgis.com/home/item.html?id=8ac63f8b93674729b2c7c0a3bb53ac39) tie the west ramp to SWALK 7437 and east to 7330 via historical PAVE_MARK 19584 and 19585. The [2011 plan](https://www.amherstma.gov/DocumentCenter/View/4985#page=12) shows seven bars across an eight-foot opening. The [line details](https://www.amherstma.gov/DocumentCenter/View/4985#page=16) and [ramp schedule](https://www.amherstma.gov/DocumentCenter/View/4985#page=18) inform the proposed widths and 28 ft total span. [Spring 2025 aerial imagery](https://www.mass.gov/info-details/massgis-data-2025-aerial-imagery) resolves seven distinct peaks between the two bright end pads. The seven centers fit the design pitch within 0.131 m. Absolute registration and actual grade remain uncertain.
