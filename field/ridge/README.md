# Ridgewalk · Cherry Lane

[Play on Mac](../../../Amherst%20Ridgewalk.app) · [Watch the 17-second walk](../../../output/ridge-release-film/walk.mp4) · [Compare the front](../../../output/ridge-release-pairs/ridge-front.png) · [See the driveway from the road](../../../output/ridge-release-drive/drive-79.png)

From 175, drive forward about 48 m, turn left out of the circle and keep slightly right at Emily Lane. Look for the white house with two dormers and the curved retaining wall on your right. Its driveway is roughly 418 m along the road from the start. Park on the drive and press **F**. The private walk turns twice at the garage and leads to the recessed front door. You can also go around the outside to cross the rear deck.

## What the measurements support

This is a different property from 175. Site 63 is the internal index for record 116928_906223, town structure 4623. No street number was derived from that index. See the [survey and source register](EVIDENCE.md), [model](RIDGELINE.md), [deck](REAR.md), [planting and wall](GARDEN.md) and [preservation checks](GUARD.md).

The previous five collision rectangles blocked 5.217 m of the 19.052 m walk. The earlier step was 11.30 m from the mapped walkway endpoint. The revised front faces follow the 26 surveyed corners and restore that connection. The wall recess uses a 30-point collision ring. The original garage drive gained back 7.194 m² without changing the public road. The curved wall follows all 34 source nodes with its 18 earlier collision spans.

The roof spans two principal ridges with individual pitches, dormers and secondary sections. Median height error on the 1,565 returns shared by both surfaces fell from 25.5 to 4.2 cm, and the 90th percentile from 1.44 m to 15.1 cm. These are observations used to fit the roof. Eighty-nine of them remain over a metre from the estimated surface. The new roof covers all 1,615 eligible points. Check [the comparison code](compare-height.py) before interpreting differences in source coverage.

The survey dates differ. Door locations, window arrangement, siding, vent, finish, steps, garden species, coping height and present condition have varying degrees of uncertainty. The deck meets the existing game terrain, with a median 34 cm difference from nearby lidar at one stair. Both entrances are exterior details. No private interiors were reconstructed.

## Evidence in the player

The [front walk](../../../output/ridge-release-walk/ridge-walk.csv) follows injected F, W, Q and E inputs in the standard movement loop. It covers 52.815 m, the garage apron, path bends, both camera changes, front door, return and car reentry in 1,068 samples. The [rear traversals](../../../output/ridge-release-climb/ridge-rear.csv) cross 11 and 12 treads and two deck levels each way. All 454 body and camera samples are identical to the prior build. A low pine limb hid the player at frames 0 and 34 on the 7761 approach. A single variation of the existing tree keeps its trunk, height, upper branches and rotation and bends the low stair-facing tips inward. [The new image check](check-rear-walk.py) rejects both occluded images. All 16 new views are clear.

Thirty-five repeatable cameras include two near/far pairs and anchors outside the site. The four magnified detail regions retain 86%, 74%, 100% and 96% of strong edges. These test the same property's shape across the switch. Other houses and road edges still lose detail. Eighteen additional captures cover three angles in sun, overcast, rain, mist, dusk and late rain.

Both drives used 1920×1080 Metal, offscreen with a 60 Hz simulation clock, scripted steering, throttle and brakes, and HUD disabled. The screen was locked. These are diagnostics and provide no presented frame rate.

| Drive | Distance | Grounded moving samples | GPU p95 / peak | Streaming p95 / peak | Wall intervals over 33.33 ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| [House approach](../../../output/ridge-release-drive/run.txt) | 134.92 m | 939 of 939 | 12.58 / 26.34 ms | 0.036 / 3.79 ms | 6 of 981 |
| [Start by 175](../../../output/ridge-replay/run.txt) | 135.75 m | 1,090 of 1,090 | 16.12 / 26.30 ms | 0.04 / 2.54 ms | 6 of 1,133 |

All twelve long intervals immediately followed PNG captures. The largest wall intervals were 140.42 and 173.38 ms. A previous trial also showed a 35 ms delay away from a capture with only 0.043 ms of streaming. The cause is unknown. Test real presentation using the window mode when the display is available. Keep native 1080p at 30 fps as the minimum target, with 60 preferred.

## Reproduction

Use the project root. The source baseline is `.source-versions/hearth-release-01`. This build used Unity 6000.7.0f1 on Apple Silicon. The eight map artifacts were rebuilt and byte-compared from the pinned inputs. The new atlas overlays only the measured property's 9 by 12 pixel bounds, altering 57 pixels. Other cells and the other 65 catalogue parcels are protected. A full atlas redraw could include unrelated pending work.

~~~sh
bash scripts/field/ridge/repack.sh .cache/ridge-new-replay
npm run check:properties
npm run check:streets
npm run check:map
npm run check:ridge
PARK_PLAYER='Amherst Ridgewalk.app' npm run check:park -- output/park-new-ridgewalk
~~~

Use fresh names for all capture outputs. The following test runs avoid the shared save. Run one native player at a time. The last command uses a visible focused window.

~~~sh
c=scripts/field/ridge
app='Amherst Ridgewalk.app'
prefix=ridge-new
for k in climb views walk rear distance extra detail weather film; do
    bash "$c/run.sh" "$app" "$prefix-$k" "$k" || break
done
bash "$c/drive.sh" "$app" "$prefix-drive" replay
python3 -IB "$c/encode.py" "output/$prefix-film" --verify "output/$prefix-walk"
node "$c/compare.mjs" "output/$prefix-pairs" "output/$prefix"
npm run check:ridge -- "$app" "$prefix"
bash "$c/drive.sh" "$app" "$prefix-window" window
~~~

## Open review items

The upper façade and glass still look sparse in some light. Dusk produces a curtain-like reflection in some garage panes. A hairline seam appears on the entry return and two tiny inward-facing bevel triangles remain at the hidden gable end caps. The return camera can crop a trailing shoe beside the wing. Two inspection views sit inside foliage. The original PS3 visual target is still ahead of the game. The next [property survey](NEXT.md) identifies a neighboring walkway and driveway conflict. Keep the original property identities, deck alignment, physical contacts and distant profiles in the next pass.
