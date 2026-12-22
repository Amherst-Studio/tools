# Harvard Avenue and North Whitney Street

[Open the Mac game](../../../Amherst%20Whitney.app) · [Drive east](../../../output/whitney-verified-ride/drive.mp4) · [Walk south](../../../output/whitney-verified-film/walk.mp4)

Search **Harvard & North Whitney** on the map and choose **Go There**. You approach on the first named road. Reversing the street names starts you on North Whitney. Stop on Harvard before the white line and watch cross traffic. The two houses are east of the junction.

## What changed

[Before and after the crossing](../../../output/whitney-pairs/whitney-plan.png) · [North house](../../../output/whitney-homes/whitney-north-wide.png) · [South house](../../../output/whitney-homes/whitney-south-wide.png)

The [survey fit](REGISTER.md) puts the center of the 2009 junction 0.40 m from the mapped intersection. The turn connections, elevation profiles and travel distances stay the same. There are two [inbound stops](STOPS.md) on Harvard. Two duplicated outbound controls were removed. North Whitney has through traffic. The [western crossing](PAINT.md) joins two surveyed walks with 103.36 m² of reconstructed bituminous surface. The survey fixes the crossing edges. The nine bars between them are estimated from the visible paint. The [poles and spans](SUPPORTS.md) use four measured supports. The street-name post moved to the northwest verge. Its precise position is inferred.

Over 1,375 metres of Red Gate Lane and North Whitney Street, 2025 aerial imagery provided insufficient evidence for the generated double yellows, white edge lines and painted shoulder strips. The revised marking layer removes those continuous stripes. The 168 triangles of rail warning paint are unchanged. Foliage, wear, gaps between survey dates and later road work limit confidence. This is a historical reconstruction for a game.

The [two houses](entry/ENTRY-EVIDENCE.md) use the 2009 footprints, 2015 lidar fits for 23 roof planes, mapped walks and drive contacts. The new north house has a high hip, a lower wraparound porch roof, a connector and a gabled garage. The south house has a projecting gable, separate wing and a stair at the west walk. Siding, paint, window patterns, garage doors, lamp positions, railings and portions of the entry layout are interpretations. Independent facade photography would improve confidence.

## Reproduction and acceptance

The geometry baseline is the local snapshot `strong-release-01`. [replaces.json](entry/replaces.json) records the original three kits and collision boxes in block 4,7. Rebuild near and distant houses together. Run the shared-house and sill generation after the world bake to avoid drawing the old and new houses simultaneously. The current build registers the three addresses when loading the skyline, which rejects an obsolete shared-house file. Both house models keep all their roof, glass and stair triangles through the transition. At extreme zoom there is a visible change in road texture and pole detail. The [near](../../../output/whitney-verified-distance/whitney-inner-south.png) and [far](../../../output/whitney-verified-distance/whitney-outer-south.png) comparison uses a 4.7 degree camera.

The ground audit found [18 base-color samples](../../../output/park-whitney-verified/check-pavement-edges.log) that differ from a constant-width road estimate. The combined check measures the 2009 road boundary and the signed asphalt field at each sample. Five lie on rendered pavement, one at the surveyed transition and twelve outside the surveyed road. All retain the firm contact class. A nominal wide wheel track just clips one blended edge near the north approach for about 15 mm of travel. The visual mix can vary with shader noise. [The continuous check](edge-contact.py) covers the wheel tracks, and [the global audit](../../check-road-continuity.mjs) separately checks route centers and both margins.

Run from the project root with the local survey caches and previous snapshots available.

```sh
npm run check:map
npm run check:streets
npm run check:properties
PARK_PLAYER="Amherst Whitney.app" npm run check:park
npm run check:whitney
```

The last command checks the signed Mac package and existing recordings. To refresh evidence in new directories, choose a fresh key and run the following sequence. Only run one game process at a time. These checks never write a gameplay save.

```sh
set -e
app="Amherst Whitney.app"
key="whitney-$(date -u +%Y%m%d-%H%M%S)"
c=scripts/field/whitney
p=.cache/alignment/tools/bin/python
bash "$c/ground-survey.sh" "$PWD/$app" "output/$key-ground"
for mode in roofs homes lots distance drive walk views extra film ride
do
  bash "$c/run.sh" "$app" "$key-$mode" "$mode"
done
python3 -B "$c/encode.py" "output/$key-film" --verify "output/$key-walk"
"$p" -IB "$c/encode-drive.py" "output/$key-ride" "$app" --verify "output/$key-drive"
npm run check:whitney -- "$app" "$key"
```

The recorded drive checks the two cars approaching from both directions. The walking test follows the same crossing in reverse. All 5,108 rolling tire checks passed in the first four passes. The walker’s largest step was 16.36 mm over 626 samples. A sole probe briefly reached 5.82 mm below the lip on the return. These are deterministic 1920 × 1080 Metal renders without the HUD. The MP4 playback rate does not establish live frame timing, GPU use, input latency or freedom from occasional stalls. A focused 1080p HUD drive on the M1 Pro remains the performance check.

## Next field checks

Inspect the two southbound and northbound approaches at Whitney and Main before changing the next duplicate stop pair. Use the same address, survey, near model, distant model and collision comparisons for neighboring homes. Keep the photographed or measured features distinct from details inferred for the game.
