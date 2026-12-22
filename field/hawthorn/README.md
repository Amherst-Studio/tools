# Hawthorn · The northeast bend

[Open Hawthorn](../../../Amherst%20Hawthorn.app) · [Compare native views](../../../output/hawthorn-review/house.png) · [Walk the front path](../../../output/hawthorn-release-stairs/hawthorn-front-050.png)

## What changed

The tan house with a red door on the northeast bend near 175 Cherry Lane now uses the outline of Amherst structure 4591. The identifier is a town record. It does not specify a street number. The [field study](../stroll/next/README.md) links the 2009 landbase, 2015 lidar and 2025 aerial observations with their terms. The [roof comparison](../stroll/next/roof/README.md) found a median vertical error of 366 mm for the previous roof and 65 mm for the replacement at 1,245 common returns. The new model includes the 22 wall corners, attached garage, front gables and chimney. The garage opening follows drive 1090. Path 2454 leads to a recessed doorway. Rear stair 7741 replaces the old deck. Openings, finishes, tiny gable, landscaping and exact stair construction remain estimates. The survey says little about changes after capture.

The [migration contract](../gables/migration/README.md) protects the neighboring geometry, the retained plants and vehicle anchors. The signed checker confirms that only the contacts in world cell 5,−8 changed. All 32,699 other world cells and this cell’s terrain remained intact. The raw study and the finish pass differ in 231 texture coordinates, preventing a false stripe on the roof. The first seven houses retain Gables’ distance treatment. The [garden review](garden/REVIEW.md) covers three additional yards.

## Native evidence and limits

* The [14 fixed views](HOMES.md) pass. Open the [garage approach](../../../output/hawthorn-release-homes/bend-turn-1090.png), [front door](../../../output/hawthorn-release-homes/bend-eye-2454.png) or [back steps](../../../output/hawthorn-release-homes/hawthorn-7741.png). The camera and ramp tests passed for all 334 samples. The rear foot-contact proxy flagged 25 positions, with a minimum of −133 mm. Linden addresses these separately.
* Four strict garden image tests failed. Both beds and wall 1989 stayed visible. The flowers beside the new doorstep disappeared beyond the 795 m block cutoff. Keep the [source measurements](garden/REVIEW.md) separate from the later Linden results.
* The three 1,633-update drives matched Gables’ commands, trajectory and tire response. These were fixed-step 1920 × 1080 Metal replays with the HUD off and VSync off. The two drives without screenshots each exceeded 33⅓ ms once, peaking at 50.64 and 56.52 ms near application age 15.33 seconds. Streaming at those points measured 0.031 and 0.030 ms. The screenshot run had seven ordinary overruns up to 126.34 ms, plus eight readbacks. Positive GPU samples numbered 1,633, 9 and 1,633 respectively. The warm GPU result is inconclusive. These measurements cannot establish displayed frame rate.

## Verification

From the repo root, `npm run check:hawthorn` inspects both signed apps, project restoration, the installed bytes, profiles, image pairs, walk and replays. It returns failure for the garden and frame-time limits above. No thresholds were relaxed. The independent block proof also ran against the isolated assembled world, including 889 walk pages, 1,989 yard checks and 6,400 stair probes. The broad map, streets and properties checks ran on the Gables project.

The Unity source in `.source-versions/hawthorn-native-01` is the installed release. The normal working project was restored to `.source-versions/gables-release-01`. Rebuild from a local checkout with the Bend and Gables snapshots, survey caches, project dependencies, Node 22.23.3, Python 3.12 with NumPy and Shapely, and the Unity 6000.7.0f1 editor with DotNetSdk. Use a fresh directory and player name. Leave AMHERST_GRADE_INPUT and AMHERST_LOT_CONTEXT unset.

```bash
bash scripts/field/gables/stage.sh study-4591
bash scripts/field/hawthorn/overlay.sh .cache/gables-study-4591 .cache/new-4591
python3 -IB scripts/field/hawthorn/build.py .cache/new-4591 HawthornTrial hawthorn-trial-02
```

The overlay only writes changed files. The build transaction keeps each old file and restores it after the editor exits. Future build hashes may differ. Run the signed checks against the original artifacts. The release runner takes a local app, an unused output key and a camera group such as `homes`, `front`, `deck` or `stairs`.
