# Main Street at North and South Whitney

[Open Amherst Junction](../../../Amherst%20Junction.app) · [Drive north](../../../output/junction-verified-ride/drive.mp4) · [Walk east](../../../output/junction-verified-film/walk.mp4)

Press **M**, click the search field, type **North Whitney & Main**, press **Return** and choose **Go There**. Search **South Whitney & Main** to start facing north instead. Both searches returned the shared Main Street intersection in the signed player.

## What to look for

- [From North Whitney](../../../output/junction-pairs/junction-from-north.png) the old back-facing stops and full-width lines have gone. Main remains the through street. [The name post](STOPS.md) sits outside the crossing and its exact support position is inferred.
- [The southwest corner](../../../output/junction-pairs/junction-west-main.png) now has the curved veranda, dormer, chimney stacks and offset rear wing of [town structure 9465](entry/NOTE9465.md). The unpaved drive ends east of the house.
- [The southeast corner](../../../output/junction-pairs/junction-east-main.png) has two entrances on the paths, a high gable, a lower wing and a garage accessed from Whitney. [Town structure 9460](entry/EAST.md) preserves its ten measured corners. Its garage thresholds follow the grade.
- The [four walks](WALK.md) and [two crossings](PAINT.md) preserve the existing road profile. The aerial evidence supports eight transverse bars on the north side and two strongly visible plus two inferred on the south side. The shoulder on the northwest walk had to be cut back. The south leg's automatic striping has been removed through to College Street. Its measured lane width still differs from the game in places.
- [Four more utility supports](SUPPORTS.md) and cables connect the streets visually. The distant renderer keeps the pole runs at this junction and at Harvard Avenue.

Town records and laser measurements support the shape of each property. Windows, doors, lights, facade finish, some wall heights and the partly obscured paint are reconstructions. The two houses are exterior models. The roof fit measures agreement with the sampled surfaces. It cannot establish how the houses looked on any particular childhood visit.

## Player evidence

The signed Apple Silicon player rendered 33 matched views on Metal, with 25 unchanged comparison areas. [Both before and after](../../../output/junction-pairs/report.json) use the same cameras. The 76 player stills also include 14 walk frames, 20 vehicle frames, five Harvard distance checks and four views of the Main Street tile boundary.

Both cars completed both approaches with 5,052 of 5,052 moving wheel contacts and a stop before the line. These scripted drives found enough room on Main to depart without waiting for a gap. They do not cover every traffic pattern. The camera clips record the game at a fixed time step without the HUD or sound. Playback at 30 frames per second is independent of frame delivery while playing.

The walk crosses North Whitney in both directions, 18.37 m each way. Before the yield fix a car blocked seven visibility checks. Both Whitney stops now hold for a walker at either crossing, including the walk edges. The same 678-frame path then left at least 5.13 m clear around the walker. The south walk has surface and stop checks. The filmed walk covers the north one. Some grass remains near the western step. The corner buildings survive the distance switch, while asphalt and sidewalks visibly soften.

## Reproduce

From the project root, using the existing survey cache, run the checks below.

~~~sh
npm run check:junction
npm run check:map
npm run check:streets
npm run check:properties
PARK_PLAYER="Amherst Junction.app" npm run check:park -- output/park-junction-repeat
~~~

Use fresh folders for any new captures. The signed player test harness disables personal saves. [run.sh](run.sh) accepts views, extra, landmarks, distance, seam, walk, drive, film and ride. [ground-survey.sh](ground-survey.sh) records both ground pages. [check.sh](check.sh) checks the packaged bytes, site evidence, contact and clips. The [camera notes](CAMERAS.md) document viewpoint selection. The map comparison starts at the frozen Whitney source version. Keep the signed builds and historical captures for replay.

For the road payload run the isolated roads pass with [stage.mjs](../crossing/stage.mjs), then [finish.mjs](finish.mjs) with that stage and a fresh output path. The latter checks the paint and signs against the Whitney baseline and retains the 52 supplementary posts. The general name-posts pass writes the same pedestrian zones. Generate [the house and utility layers](../../architecture.mjs) before public-walks, sill-fit and houseline-sites. Only the index, world, curb margins, two Junction resources, walks, sills, home sites, apron pages, road rules, paint and distant atlas should change from the baseline map. Terrain, road grades, travel network and underlying property sources stay intact.
