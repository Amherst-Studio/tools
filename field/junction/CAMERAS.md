# Main Street and the Whitney approaches

Run from the repository root. Preserve output/junction-before, output/junction-before-extra and output/junction-before-landmarks, which contain the original Amherst Whitney captures. Give the next player a new prefix. Each run writes one set.

```sh
d=scripts/field/junction
node "$d/compare.mjs" --inspect --baseline
bash "$d/run.sh" "$APP" junction-trial-views views
bash "$d/run.sh" "$APP" junction-trial-extra extra
bash "$d/run.sh" "$APP" junction-trial-landmarks landmarks
node "$d/compare.mjs" --inspect output/junction-trial
node "$d/compare.mjs" output/junction-pairs output/junction-trial
```

The player path goes in APP. A fresh comparison destination saves nine matched panels and the measurements in report.json. Each panel preserves both original 1920 × 1080 images and verifies the decoded RGBA bytes. To inspect a partial capture, provide the views folder followed by the extra and landmarks folders as they become available. The old-wall checks require the landmarks set.

| Evidence | What to inspect |
|---|---|
| from-north, from-south, leave-north, leave-south | The original player shows a STOP on departure as well as arrival. Review readable signs in both approach lanes and clear exits at 1.32 m. |
| main-east, main-west, sign-north, sign-south | Review the through approaches and shoulder placement. The side-facing STOPs on Main should not read as frontal controls. |
| walk-ne, walk-nw, walk-se, walk-sw, blade | Follow both crossings from eye height in each direction. The old blade stands inside the northwest path. Check its replacement for a clear passage and legible wording. |
| lip-ne, lip-sw, toward-east, toward-west | Inspect both asphalt transitions at 1.02 m and then from above. The tree obscuring oblique is retained as a control. Use toward-west for an unobstructed overview. |
| plan | Inspect two bars, two pairs of rails and eight northern and four southern rungs. The exact configuration is a model inference, particularly on the shaded southern approach. Check Main separately for continuity. |
| west-main, west-door, west-side, west-drive, west-corner, west-roof | The control path 5122 terminates at siding. Its side door lacks stairs. Look for the fitted footprint and roof of structure 9465. |
| east-main, east-door, east-side, east-drive, east-corner, east-roof | Check structure 9460 against the approach on path 5116, western path 5060 and drive 2471. Part of the roof is obscured by a tree. |

The camera rows, original PNGs and player identity are checked before comparison. Twenty-five fixed background regions outside the two house footprints must match at zero displacement, with a unique best offset in a four-pixel radius and mean absolute RGB error below eight. Close views with no stable background use their fixed camera IDs and require visual review. Six independent wall or window samples guard against the previous shared houses remaining visible through the replacements. Their thresholds require a mean absolute RGB change of at least twelve and more than half of pixels changing by over six levels on a channel.

Five image sections per approach test for stop paint. Five sections per crossing count rungs, with another five each across the rails. Sampled centre paint and clear through lanes on Main are checked independently. A screen-space red face test distinguishes STOP fronts from the darker back plates in these daylight captures. It does not read individual letters or establish legal status. These fixed views do not measure performance, collisions or controls during motion.
