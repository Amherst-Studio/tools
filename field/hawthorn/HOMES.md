# 4591 camera checks

The 14-row homes.csv is accepted by the stock GableTour routine. Use the same pinned CSV in both players. The two road shots exactly reuse bend-turn-1090 and bend-eye-2454. Six close or elevated views cover the threshold, garage and drive, east side and chimney, upper roof and valley, rear wing and 7741 steps. The final six views keep the Gables front/landing calibrations at 794.9 and 795.1 m. They exercise both travel orders and the return to the starting lens.

From the project root with Node 22 and the matching project dependencies, run the following after obtaining native captures.

```sh
R=.source-versions/hawthorn-native-01/Unity/Assets/Resources
node scripts/field/hawthorn/check-homes.mjs --packet "$R/Cherry.bytes" --fronts "$R/BendFronts.bytes" --control
node scripts/field/hawthorn/check-homes.mjs --packet "$R/Cherry.bytes" --fronts "$R/BendFronts.bytes"
```

The default directories are output/hawthorn-before-homes and output/hawthorn-release-homes. Use --before and --after to select different capture directories, --app to supply the candidate product name, --packet for the proposed Cherry.bytes, and --fronts for its BendFronts.bytes. The defaults expect the Hawthorn resources under Unity/Assets/Resources. The --geometry mode checks only the calibrated terrain and projection masks. A negative control with --after output/hawthorn-before-homes --app Gables must be rejected because it reuses the previous house.

All visibility tests are selected from the proposed geometry before the native pixels are read. The approach and far cameras share the same house positions. At distance the foreground uses the actual BFR2 drapes and camera-relative Horizon grid. Grounded positions and inverse depth come from the Float32 model and calibrated grade mesh. Occlusion by unrelated trees, parked cars and sky is not modeled. The Gables statistics therefore describe comparison areas at fixed camera angles, not a semantic map of its older house.

The checker validates camera coverage, app identity, 1920×1080 offscreen Metal rendering, broad exposure and missing-material symptoms, and initial evidence of a refitted house. The 795 m thresholds match the Gables view tests. Mean largest-channel change must stay below 5 with fewer than 6% changing by over 15 levels. On returning to a lens the limits are 4 and 4%. Original and candidate comparisons use exactly the same projected samples. Inspect full-size captures as well, especially roof courses, gutter shadows, ground and foundation contact, trim and sash legibility. A numeric pass cannot establish fine art quality, ownership accuracy or frame rate.

The optional check-cap.mjs reads output/hawthorn-release-homes/hawthorn-roof.png by default and accepts a different PNG as its first argument. It projects the pre-fix repeat at V 0.9921875 on two unobstructed pitches and reports mean luma at the repeat, 0.20 m to each side, and the repeat's excess over those two courses. On the old and corrected UV diagnostic projections the main pitch changed from +45.20 to −1.10 levels, and the lower front pitch from +37.78 to −1.26. These CPU figures establish the test sensitivity only. They are not native measurements. The historical Gables dormers have an entirely different footprint and cannot be sampled with these coordinates.
