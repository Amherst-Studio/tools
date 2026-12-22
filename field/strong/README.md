# Wildwood at Strong Street

[Play on Mac](../../../Amherst%20Strong.app) · [Walk across the exit](../../../output/strong-verified-film/walk.mp4) · [Compare the paint](../../../output/strong-pairs/strong-plan.png) · [See the curb returns](../../../output/strong-pairs/strong-walk-west.png)

## Finding it

Use M to select Wildwood Elementary. Drive or walk north from the west side of the school toward Strong Street. Pass the raised crossing near the school. The next crossing spans the driveway mouth at Strong Street. Look for the outbound STOP on the right and a utility pole carrying a light arm beyond it.

## What changed

The earlier player had two outbound stopping stripes and concrete covering part of the pedestrian paint. This release places one skewed 12-inch stripe and twelve bars between two rails, matches the control to the outbound lane, trims both shoulder strips and connects the curved curbs to sloping warning panels. It also adds the three reconstructed poles, two spans of wiring and their collision bases. The light fixture has no new dynamic light.

The [survey](EVIDENCE.md), [plan and lidar ties](TIES.md) and [adjusted placements](placements.json) distinguish source locations and estimates. The road profile and route graph are unchanged. The evidence dates range from 2009 to 2025. These sources leave the precise warning texture, hardware, upper wire configuration and some curbs uncertain. Two bases were adjusted to clear the path. The placement ledger gives their original coordinates and reasons.

## What the tests establish

- The [signed pack report](../../../output/strong-check/signed-verified.json) checks 23 streams and 56 embedded resources against this checkout. It accounts for every changed face, old and new ground sample, contact mask and control relative to the local Westgate snapshot. 32,699 other world cells and 3,595 other paint pages match byte for byte. The surviving tree candidates retain their earlier positions, rotations and species draws.
- The [matched camera report](../../../output/strong-pairs/report.json) covers 14 native views. Thirteen background windows registered without translation. Five rows and five columns verified the count of exposed bars and stopping stripes.
- Both [test vehicles](../../../output/strong-check/drive-verified.json) use scripted key events through the existing car controller. The driver follows the paint bend, brakes, waits for a clear turn and joins eastbound Strong. At 30 steps/s both held for 51 updates. All 2,592 moving tire samples were grounded. At the closest point the GT's projected exterior cleared the white edge by about 3 cm. This is a tight scripted path. Normal handling and guided-ride routing are unchanged.
- The [foot test](../../../output/strong-verified-film/clip.json) compares both directions, with 834 samples across 45.2 m of travel. The largest per-update height change was 14.4 mm. The 319-frame film includes both lips. Its 30 fps is an encoding rate. All sessions use fixed-step Metal at 1920 × 1080 offscreen without a HUD. They do not measure live frame pacing.
- The [verification log](../../../output/strong-check/verification.log) contains reprojection, paint and contact checks. The shader fallback and player exception checks are separate from archive integrity.

## Repeat locally

The Mac player requires no development tools. Verification uses the existing local Unity project, frozen snapshots, Node 22, Python environments and survey caches referenced in the evidence notes. From the repository root run the commands below to inspect the completed capture.

```sh
npm run check:strong
npm run check:map
npm run check:streets
npm run check:properties
PARK_PLAYER='Amherst Strong.app' npm run check:park -- "output/strong-park-$(date -u +%Y%m%dT%H%M%SZ)"
```

For a new camera pass use a fresh key and run the native sessions serially. The generic Mac build script checks its reserved preview before renaming the app. The film verification compares the repeated walk to the independent still pass.

```sh
set -e
app='Amherst Strong.app'
c=scripts/field/strong
key="strong-$(date -u +%Y%m%dT%H%M%SZ)"
for mode in drive views extra walk film
do
  bash "$c/run.sh" "$app" "$key-$mode" "$mode"
done
python3 -B "$c/encode.py" "output/$key-film" --verify "output/$key-walk"
node "$c/compare.mjs" "output/$key-pairs" "output/$key-views" "output/$key-extra"
npm run check:strong -- "$app" "$key" output/strong-check
```

## Next field checks

A dark ground patch persists on the east verge. The north edge stripe sits about 0.36–1.68 m south of the observed line at sampled positions. Review the full carriageway, north sidewalk ends, nearby tree and slope together before changing the width. The town-wide control audit flags other possible duplicated stops. The [Harvard Avenue investigation](town/harvard/README.md) is a staged comparison only. No signs or rules at that junction have changed in this release.
