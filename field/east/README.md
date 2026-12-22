# Eastbank on Cherry Lane

[Mac game](../../../Amherst%20Eastbank.app) · [Walk](../../../output/eastbank-release-film/walk.mp4) · [From the car](../../../output/eastbank-release-drive/drive-176.png) · [Before and after](../../../output/eastbank-pairs/east-walk.png)

Follow the Cherry Lane loop clockwise from 175. Keep right at the first fork. Returning to the start, look left for the pale blue house just before the basketball hoop. Exit the car with **F**. The path starts beside the garage and leads past the flower beds to the porch. You can walk around the outside to the back deck.

## One property

The reference is town building 4571, 43.4 m east of the anchor of 175. It has no assumed house number. [The property record](record.json) preserves its earlier state. The [survey and roof](SHELL.md), [former chimney](STACK.md), [garden](GARDEN.md) and [back deck](DECK.md) give the source dates and their limits. The historic town outline and laser points support the walls, grades and roof. The colors, windows, posts, plants, tread count and furniture include interpretation.

The earlier entrance missed the town path end by about 4 m. The wall overlapped 2.24 m² of front walk and 5.95 m² of driveway. In the revised model the 1.04 m gap between rails aligns with the front walk and the door is centered within one pixel in the [fixed entrance view](../../../output/eastbank-pairs/east-door.png). This pixel measure checks the game camera. The survey has its own error. The lowest riser is visibly shorter on its uphill side. The doors have no interiors.

The 2009 TOA survey is credited in the linked notes. Existing OSM attribution and game credits continue to apply. The original five parked-car transforms, garage apron grain, mailbox guide and detached gardens remain. The project keeps the old distant ground color mask separate from the surveyed drive. The new drive protects 21 more samples. A local atlas patch changes 36 pixels. The 39,923 replacement triangles belong to this property. The 250,209 other Cherry Lane triangles and all 32,699 other world cells are unchanged. See the [separate issue affecting 175 at long range](NEXT.md).

## Signed player observations

* Two complete walking traces match, including the path to the porch and back, car exit and reentry, 970 samples and 47.58 m. The inbound movie has 462 frames at 30 Hz. The reverse trip is covered by the trace.
* The [back route](../../../output/eastbank-release-climb/east-back-034.png) measures 226 updates with the platform and all four treads checked in each direction. A trial exposed the ends of 14 bars above the rail. The revised bars seat at least 13 mm inside both rails. Six pixel checks on the two rails confirm this correction in the player.
* The signed Ridgewalk and Eastbank builds have 33 [matched views](../../../output/eastbank-pairs/report.json). Four further views check ground transitions. Weather tests cover three viewpoints and six light or precipitation settings.
* The display was locked. These are 1920 × 1080 Metal offscreen replays on M1 Pro, without HUD, using fixed time and scripted accelerator, steering and brake inputs. The capture costs are included. There is no presented frame-rate result here.

| Route | Updates | GPU p95 | GPU max | Updates over 33.33 ms | Longest wall interval |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Clockwise loop, 195.10 m](../../../output/eastbank-release-drive/replay.csv) | 1,633 | 13.19 ms | 20.33 ms | 9 | 147.68 ms |
| [Departure, 135.75 m](../../../output/eastbank-replay/replay.csv) | 1,133 | 16.18 ms | 25.36 ms | 6 | 155.83 ms |

Fourteen long updates immediately followed screenshot captures. The remaining delay at update 804 on the loop measured 92.79 ms. The same position took 11.94 ms in the trial. The recorded stream work there was 0.024 ms. The cause remains open.

## Reproduction

Use the project root and the pinned Ridgewalk control. Run each player in sequence. All output names must be fresh. The staged bake rewrites none of the live inputs. The release check reads the saved captures, including the encoded clip.

~~~sh
bash scripts/field/east/bake.sh .cache/east-audit --verify
npm run check:properties
npm run check:streets
npm run check:map
npm run check:ridge
PARK_PLAYER='Amherst Eastbank.app' npm run check:park -- output/park-east-audit
npm run check:east
~~~

To repeat the field runs use the following commands while Eastbank is the active source version.

~~~sh
set -e
app='Amherst Eastbank.app'
tag=eastbank-repeat
c=scripts/field/east
for mode in walk climb views rear extra detail distance drape weather film; do
  bash "$c/run.sh" "$app" "$tag-$mode" "$mode"
done
bash "$c/drive.sh" "$app" "$tag-drive" replay
python3 -IB "$c/encode.py" "output/$tag-film" --verify "output/$tag-walk"
bash "$c/check.sh" "$app" "$tag"
~~~
