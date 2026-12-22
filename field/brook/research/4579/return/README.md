# Blue house service approach

The original sash can fit beside a passable service path. The exact old garage and porch positions cannot preserve all the surveyed paving. Keep the original features as a design constraint and refit the whole front return before release. This is an offline geometry comparison only.

![Mapped and proposed footprints](plan.svg)

## Evidence

Frozen Linden Pond packet 7 contains the blue house at Cherry Lane town feature 4579, record 117181_905945. The first 2,738 faces of that packet form the model. The study uses the actual decoded vertices, cell 5,−8 footprint rows 1 through 3 and the archived 2009 town shapes in scripts/field/stroll/next/plan.json. The 2015 side-approach laser subset contains six returns. Two ground-class returns at local (−2.443, 4.026) and (−2.536, 5.570) lie inside the original model and on 2437. Both clear the town wall. A third ground-class return lies 201 mm behind the nominal frontage. The data support restoring the passage but do not locate the door, exact wall thickness, gutter outlets or window reveal to centimeter precision.

The original garage at 1.52837 radians differs by 0.599 degrees from the surveyed 1.53881995 radians. It already overlaps 0.03472 m² of driveway 1083. The original 5.06 m opening center is 459 mm off the measured drive edge midpoint. That edge spans 6.034 m and does not establish the door width or exact center.

## Reversible trial

Keep the existing gallery roof, garage slope, original angled door and lamp assemblies, all panes, steps, solar panels, floor heights, driveway guide and car 47. No vertices or features are deleted. Register the west wall of the low front volume to the measured line, extending it to the two original seams. In the old frame this shifts its endpoints +418 mm and +392 mm along u. Shift the two jambs, infill and matching cap edges. Keep all sash proportions and give the full side assembly a 25 mm inward reveal. Move three downspouts along the existing eaves by +0.49 m, −0.72 m and +2.16 m. These clearances are proposed, not measured details.

The calculations change 156 faces and retain 2,582 exactly. Changed faces preserve triangle orientation. The shape test includes solid footprints plus the plan projections of house faces between 0.62 and 2.65 m above datum around approach 3999. It assumes a 240 mm test radius with the final standing position 320 mm short of the surveyed endpoint. This test excludes planting, active terrain movement, threshold collision and a camera.

| In-memory variant | Remaining 2437 area under solids | Body-axis minimum | Unusable length before final stance |
|---|---:|---:|---:|
| Signed Linden Pond | 1.070 m² | 0 mm | 2.532 m |
| Register return only | 0.053 m² | 140 mm | 568 mm |
| Move downspouts as well | 0.053 m² | 237 mm | 131 mm |
| Recess the entire sash too | 0.053 m² | 262 mm | 0 mm |

The last variant has just 22 mm of spare width at the sash. The final 291 mm of the centerline remain unavailable for a body of this radius. The trial does not prove an opening at the endpoint.

## Why this is not a release patch

- The current sidewalk was clipped around the original solids. It is missing about 1.110 m² of 2437. Changing only the wall would expose bare ground. Restore both 2437 and 2436 and preserve 3998, 3999, 6412, 7880 and stair 7731.
- The signed front projects 151 mm beyond the surveyed corner. A further footprint trial aligns that front against the survey and reduces 2437 overlap to 0.00012 m² and 2436 overlap to 0.00001 m². It would leave up to a 63 mm gap if the wall and gable were shortened without reprofiling to the old eave. The side overhang would reach 664 mm if its original roof stayed in place. Check and re-seat the roof and eaves as a unit.
- The old main downspout ends inside the covered volume. This remains true after its proposed shift. The proposed garage pipe footprint overlaps 0.007 m² of surveyed driveway beside the bay. Route both through verified elbows or brackets, preserving the garage lamps and guide.
- Obtain a permitted oblique image or measured survey of the service corner, garage jamb and both downspout runs before claiming exact fidelity. The narrow 1.112 m wall span at 3999 is sufficient for a plausible side access but does not verify one. The first service footfall and threshold heights, front step count, siding returns and exact window recess are still inferred.
- Future validation should replay the signed asset guards, the original narrow plant test one directory up, both walk legs, stair coverage, and close native views. No launch, bake, terrain edit or live change was used for this comparison.

## Reproduce

From the workspace root with the existing alignment interpreter and signed baseline available, both commands write only to stdout.

```sh
.cache/alignment/tools/bin/python -IB scripts/field/brook/research/4579/return/roof-corner.py | cmp - scripts/field/brook/research/4579/return/measurements.json
.cache/alignment/tools/bin/python -IB scripts/field/brook/research/4579/return/plan.py | cmp - scripts/field/brook/research/4579/return/plan.svg
```
