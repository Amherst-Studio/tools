# LindenPond · Cherry Lane and Puffer’s Pond

[Open the current game](../../../Amherst%20LindenPond.app) · [Gameplay pictures](../../../output/linden-review/on-the-way.jpg) · [Two-beach journal](../../../output/linden-pond-pond/skip-complete.png) · [House comparison](../../../output/hawthorn-review/house.png)

Close the other Amherst players before opening LindenPond. Releases share the existing progress file. A map jump changes the saved location. Use **M → Puffer’s Pond → Go There**, stop, press **F**, walk down the path from State Street and step onto the sand. **U** lines up a stone. Press **U** again while the gold marker crosses the green band. The challenge is five skips at each beach. Look up **North Beach** in the map for the Mill Street trail. **J** shows the two bests. **P** still takes a postcard for the original trip.

**WASD** drives or walks, **Shift** runs and **C** changes camera. When parked, **B** changes the car, **K** changes its color and **N** cycles travelers. **Tab** opens the inspection camera. **T** changes time and **Y** changes weather.

## Who built and checked what

| Assignment | In the game | What the Mac tests established |
| --- | --- | --- |
| Character movement | Foot placement uses the measured stair run and a matching arm cadence at 7741. The original walk animation fades back in on the landings. | All 334 front and rear samples kept the same player path and framing. Contact warnings fell from 25 to zero. At [rear step 36](../../../output/linden-release-stairs/hawthorn-sole-036.png), the support estimate changed from −133 mm to +8 mm. The native trace covers one adult. All three were simulated offline. |
| Vehicle art | Machined rotor bands, tire sidewalls, satin rims, coupe hubs and perforated upholstery on existing player vehicles. | [Close wheel view](../../../output/linden-release-cast/wheel-coupe.png) and [driver through glass](../../../output/linden-release-cast/glass-coupe.png). The two-car and three-adult matrix passed 12 gait samples and two short drives. |
| Handling | Progressive keyboard steering and Ackermann angles from each car’s actual wheelbase and track. | Mean wheel-angle step fell 47.5% over the first 135 m route and 45.7% on the 195 m route. The input controller responds to the new path. It is a matched-route comparison. The original brake, grip and suspension behavior remains. |
| Traffic | Normal traffic smooths the lane and heading through short map segments and carries the remaining travel distance across a node. Wheel travel follows the offset lane. Main Street retains its special lane guide. | [Pine Street](../../../output/linden-release-traffic/linden-east.png) both ways, 36 updates in each direction at 30 Hz. The old raw lane offset jumped 0.745 m at a 29° corner. Largest new heading increment was 1.61°. No timing or right-of-way changes were made. |
| Gameplay | Timed stone skipping with a water check along each throw, projected ripples, retries and two independent bests. The new record key is separate from the trip and appearance saves. | The 1080p window test [walked to South Beach](../../../output/linden-pond-pond/skip-south.png), [scored five](../../../output/linden-pond-pond/skip-score.png), retried and kept five. It then placed the walker on northern sand and [scored seven](../../../output/linden-pond-pond/skip-north.png). Checked both records in the journal. Test mode disables real save writes. Restart persistence is unverified. |
| Geography and roads | The [Hawthorn roof and site](../hawthorn/README.md) remain intact. Additional flowers at 4591 now follow all nine terrain variants. | The 14 house views, 2,992 selected plant triangles, all 72 embedded assets and 23 streams passed. [School-route evidence](roads/READ.md) covers 4.82 km, five recorded speeds and 11 mapped crossings. A worn band near the high school remains an observation pending field confirmation. |
| Independent QA, performance and release | Separate release hashes, before and after controls, screenshots, timing traces and strict gates. | The signed Linden and LindenPond players have byte-identical UnityFS data to Hawthorn. The two Linden source overlays differ only in PondSkips.cs. The approved code and metadata manifests are [first.json](first.json) and [pond.json](pond.json). |

The earlier Linden player supplied the vehicle, stairs, traffic and garden evidence. Its first automated pond walk hit the parked car on the diagonal out of the driver’s door. In LindenPond the walker takes 41 steps around it using normal collision checks. The final signed player supplied the actual pond window test and both long handling replays. The release retains existing licensed assets and the credits in the game. No paid asset or service was introduced.

## Remaining work

* **Pacing**. The M1 Pro ran two 1,631-update, fixed-step, 1920 × 1080 Metal replays with the HUD hidden. Hawthorn was idle in the background. GPU samples were present on every moving and stopping update. Pre-drive settling was measured separately. A focused window needs its own measurement.

| Replay | Wall p95 / max | Wall above 33⅓ ms | GPU p95 / max | Stream p95 / max |
| --- | --- | --- | --- | --- |
| [Clean](../../../output/linden-pond-clean/replay.csv) | 20.68 / 24.65 ms | 0 | 21.19 / 28.70 ms | 0.05 / 3.58 ms |
| [Warm](../../../output/linden-pond-warm/replay.csv) | 19.72 / 110.55 ms | 4 | 19.81 / 126.73 ms | 0.08 / 20.39 ms |

The four long updates had no collection and at most 0.04 ms of recorded streaming. Most elapsed time lay between the end of a frame and the next input update. GPU timing can lag. The 20.39 ms streaming peak happened elsewhere during a ground texture update. One recurring delay was near 15.33 seconds after app launch. The cause is open. A focused HUD benchmark is required to establish the display target.

* **Braking**. Ordinary S braking brought all recorded wheels below 1 rpm while the car was still moving. The long run covered 2.27 m across 39 locked samples, 35 above 1 m/s. Space came later. Hawthorn also locked the wheels. Keep this case for tuning.
* **Appearance**. The close flower bed stays visible at the block cutoff. The changed pixel share fell from 70.65% to 7.44%, compared with 7.34% between repeated poses. Five strict image gates still failed on two plant groups and the combined mask. No thresholds were waived. The inherited GT calipers rotate with the wheels. A [separate candidate](next/Roadster.cs) passed an offline transform check and remains outside both signed players.
* **Scope**. The stone and ripples are projected HUD effects. A throwing animation and water response remain open. The first-person prompt and journal text do not always follow the camera or the completed challenge. Only the south approach was walked in this activity test. Exact present-day facades, signal timing, comprehensive road markings and visual parity with the original PS3 reference remain unverified.

## Repeatable checks

The local Mac applications use ad hoc signatures. The matching complete Unity projects are in `.source-versions/linden-native-01` and `.source-versions/linden-pond-01`. The working Unity project returns to the Gables state after each isolated build. The [pond overlay](pond/) contains the LindenPond changes above Hawthorn. The [first overlay](first/) keeps the original PondSkips.cs. For a first-release rebuild, the builder takes the shared files from the pond overlay and checks the complete staged change set against [first.json](first.json). Source versions, GIS inputs and local releases stay on the internal disk.

```bash
npm run check:linden
npm run check:linden:visual
npm run check:linden:timing
python3 -IB scripts/field/linden/lock.py --fail-on-lock
```

The first command checks the signed packages and native evidence. The following three each return a nonzero status for the documented quality failures. Run each separately. For actual camera comparisons use `node scripts/field/linden/review.mjs output/new-review.jpg` with a new output name.

From the project root, the following examples require the pinned Gables and Hawthorn snapshots, the original survey files, the installed node dependencies, the alignment Python environment and Unity 6000.7.0f1. Choose fresh suffixes, source labels and output paths. Run each player on its own. The pond tour needs a window.

```bash
c=scripts/field/linden
python3 -IB "$c/build.py" "$c/pond" LindenNext linden-next-01
bash "$c/collect.sh" LindenNext next-run traffic stairs homes cherry cast pond
bash scripts/field/east/drive.sh 'Amherst LindenPond.app' next-window window
```

The last command takes the foreground for a scripted throttle, steering and braking run. The in-game controls and road collisions are active. The check rejects lost focus and reads wall intervals and positive GPU values. The release validators are bound to the original named versions and their hashes.
