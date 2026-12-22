# Strong Street and the Wildwood exit

[Westgate controls](../../../output/strong-before) and [four landing and post controls](../../../output/strong-before-extra) were captured in Metal at 1920 × 1080. The ten [primary](views.csv) and four [supplementary](extra.csv) GableTour views are stationary. The 1.32 m views reproduce a driver's eye height, without a visible vehicle, physical steering or a HUD.

## Reproduce the comparison

From the repository root, verify the existing control. For the next run supply a different player name and use fresh output directories. Omit the extra folder if only the ten primary shots are available.

```sh
d=scripts/field/strong
node "$d/compare.mjs" --inspect --baseline --extra
bash "$d/run.sh" "Amherst NewPlayer.app" strong-new views
bash "$d/run.sh" "Amherst NewPlayer.app" strong-extra extra
node "$d/compare.mjs" --inspect output/strong-new output/strong-extra
node "$d/compare.mjs" output/strong-pairs output/strong-new output/strong-extra
```

Inspection writes nothing. Export adds captions outside the two complete original frames and rechecks each decoded panel byte for byte. The report records image hashes, player names, views, samples and registration. The source files are unchanged. The controls pin the Westgate images, the two camera lists and the reference packet. Thirteen background patches must match with no pixel shift in a ±4 px search at mean RGB error below 8 of 255. Use the provided capture wrapper and compare the camera files with the manifest. The native log alone does not record every camera parameter.

## Read the views

- In [the overhead control](../../../output/strong-before/strong-plan.png), fourteen separate bars are visible inside the 210–1630 px scan. The east sidewalk overlaps an additional stripe at the edge. The two white runs below the crossing are distinct from its southern rail.
- The [survey packet](EVIDENCE.md) projects the updated twelve bar centers to approximately x394–1525 at y420. The script checks pitch, width and center alignment on five rows, with at least four required. The five columns near x1015 check one oblique stop stripe near y611 and the absence of the old isolated stripe near y950. These checks cover the sampled image area. Verify complete paint and contact geometry separately.
- Inspect [the west landing](../../../output/strong-before-extra/strong-west-toe.png) and [the east landing](../../../output/strong-before-extra/strong-east-toe.png) from both sidewalk directions. Look for exposed slab faces, covered paint, abrupt curb ends and disconnected asphalt. Check the stop sign against the [original position](../../../output/strong-before-extra/strong-stop-bank.png) and verify the road, post and sidewalk remain distinct at eye height. [The oblique view](../../../output/strong-before/strong-oblique.png) shows the intersection context but clips the far west corner.
- Westgate controls use the original terrain. A change to the underlying grade can move the camera or its target because the lifts are measured relative to the ground. Recheck the projections if the camera geometry changes. This is a comparison of the game with published evidence of different dates. It cannot establish current field dimensions or legal compliance.
