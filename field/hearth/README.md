# Back to Cherry Lane

[Play Amherst Hearth](../../../Amherst%20Hearth.app) · [Walk from the driveway to the door](../../../output/hearth-verified-film/walk.mp4) · [Look back down the hill](../../../output/hearth-verified-walk/hearth-out.png)

Select **Cherry Lane** on the map with **M** and choose **Go There**. While in the car nearby, **H** turns the camera toward the house. Use **F** to get out. Walk up the drive beside the basketball hoop and turn along the low retaining wall by the bicycle. The path takes you to the front steps. The interior is closed.

## Site evidence

Property 117100_905895 retains structure 4572 and OSM way 217240410. The [surveyed walk and retaining walls](APPROACH.md), [painted clapboards](SIDING.md) and [planting by the driveway](OVAL.md) each have separate evidence and assumptions. The current roof, garage orientation, deck and twelve house contact boxes survive from Lookout. All other eight houses and the center island retain their original packed geometry. The movement test checks this lot. It cannot certify every address in town.

The path covers 99.9986% of the historical town polygon, up from 61.60%. Intersection over union is 99.84%, including a 24 mm joint at driveway 1077. The new paving does not overlap itself or the planting bed. This measures agreement with a 2009 record. Plant species, front-door joinery, autumn decorations, colors, window treatments and interior light are original interpretations.

## Native player review

| View | What to inspect |
| --- | --- |
| [Above the approach](../../../output/hearth-pairs/porch-plan.png) | The driveway joint and the curve past the two retaining walls |
| [By the bicycle](../../../output/hearth-pairs/porch-wall.png) | Lattice and the garden-side downspout. The two recorded walls have separate endpoints. |
| [At the front steps](../../../output/hearth-pairs/porch-path.png) | Readable house number and porch details |
| [Side of the garage](../../../output/hearth-verified-views/porch-sill.png) | The weather seal follows the sloping apron |
| [Dusk](../../../output/hearth-verified-weather/steps-dusk.png) · [Rain](../../../output/hearth-verified-weather/home-rain.png) · [Mist](../../../output/hearth-verified-weather/home-mist.png) | Reflections on the driveway, siding and windows |
| [Back to the car](../../../output/hearth-verified-walk/hearth-wall.png) | The camera eases around the end post while keeping the traveler in view |

The signed release passed 46 matched camera checks and rendered 12 additional weather views. New window shading reaches 242 original panes across nine lots. [The comparison report](../../../output/hearth-pairs/report.json) includes original and candidate file hashes. The overhead registration sample uses exposed pavement because the old patch now contains relocated shrubs.

Two 30 Hz input replays produced identical 1,084-row movement records. The 17.3 s clip follows the inbound leg. The [round trip](../../../output/hearth-verified-walk/hearth-walk.csv) covers 53.665 m, including getting out of the car and returning to it. The packed pavement supported 504 driveway and 423 path samples. The longest camera contraction at the return corner fell from 2.011 m to 0.201 m in one update. The body remains in view around the corner. The camera still comes in quickly, and the first-person transitions at frames 477 and 607 are cuts. A shoe clips a step by about 2 cm in two frames. The stair solver eases across each leading edge, so support between tread centers can differ from the timber by 6.5 cm.

## Driving and performance

[The keyboard replay](../../../output/hearth-replay/run.txt) turned, braked and stopped over 135.75 m, with 1,090 grounded samples out of 1,090 evaluated. The Apple M1 Pro rendered the scene with Metal at 1920 × 1080. The display session was locked. The replay ran offscreen with a fixed simulation step and the HUD hidden.

| Replay | Median GPU | 95th percentile GPU | Peak GPU | Wall intervals over 33⅓ ms |
| --- | ---: | ---: | ---: | ---: |
| Lookout | 12.84 ms | 15.57 ms | 24.97 ms | 6 |
| Hearth | 12.85 ms | 15.90 ms | 25.27 ms | 6 |

Every long interval followed a synchronous capture in each run. The longest Hearth interval was 148.99 ms. GPU and wall samples may arrive in different frames. These runs leave sustained 1080p HUD performance, ordinary input latency and prolonged thermal load unverified.

## Replay from the project root

The commands below use the existing asset and survey files, a signed player and the alignment Python environment. Choose a fresh output prefix. Run one player at a time.

~~~sh
app="Amherst Hearth.app"
c=scripts/field/hearth
key="hearth-recheck-$(date -u +%Y%m%d%H%M%S)"
for mode in walk views extra home weather film
do
  bash "$c/run.sh" "$app" "$key-$mode" "$mode" || exit 1
done
python3 -IB "$c/encode.py" "output/$key-film" --verify "output/$key-walk"
npm run check:hearth -- "$app" "$key"
bash scripts/pavement/replay.sh "$app" "$key-drive"
python3 -IB "$c/analyze.py" output/lookout-replay "output/$key-drive"
~~~

For a source rebuild, run `node scripts/cherry.mjs`, `node scripts/loop-packets.mjs` and `node scripts/field/hearth/build.mjs` in that order in a staging directory with its own output files. Keep the Lookout release reference. Use `node scripts/field/hearth/build.mjs --check` at the project root to compare against the active pack without overwriting it. The signed player check requires the installed streams, embedded resources and compiled code. Use `npm run check:properties`, `npm run check:streets`, `npm run check:map` and `PARK_PLAYER="$app" npm run check:park` for wider regression tests.
