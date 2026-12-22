# Wildwood Elementary · December 15

[Play Wildwood](../../Amherst%20Wildwood.app) · [Walk to the front doors](../../output/wildwood-final-film/walk.mp4) · [Compare the site](../../output/wildwood-final-pairs/wild-plan.png) · [Review the native tests](review.md)

Choose Wildwood Elementary on the map. From the drop-off area, look for the path across the long island. The doors stay closed. As you face the entrance from the lot, the yellow and blue classroom doors are to your left. To reach the bike area and picnic tables, turn right and follow the school wall. The [older player](../../Amherst%20Grove.app) and its original survey work are preserved in the Grove release and source version.

## Evidence and limits

- The [2009 survey](../../src/wildwood-parking.json) and [2025 image observations](measurements.json) establish the relationship between the parking area, the classroom frontage and the path. Apply (+0.7124, −0.5714) m once to the historical survey features in the school frame. Never shift the school or the neighborhood. The [independent fit](../../output/wildwood-release-pack/controls.json) holds out ten of 39 observations. The median residual of 4.52 cm measures relative alignment within the images. Absolute positions and present conditions remain uncertain.
- The [marker study](PAINT.md) covers 49 straight and 12 curved dividers, three hatched areas and two angled crossing legs with ten and nine bands. The crossings farther out on the approach are separate. Forty-two duplicate generic triangles are suppressed. Widths, parts of the hatching, the meaning of faded symbols and current signs remain uncertain. The model does not certify a legal traffic layout.
- PARKING 999 defines the two ends of the island. SWALK 7386 now connects the crossing legs. Both curb cuts use estimated heights. The [flagpole](FLAG.md) and collision moved 3.54 m to the same registered location. [Three points](../../src/wildwood-registration.json) on lane 2277 moved within the west aisle. Six existing parked cars use distinct bays and retain their old paint. The isolated legacy bus layer across the return lane is gone from the native game.
- The [west site register](receipt.json), [concrete pad](pad.json), [walk](walk.json), [rack design](KIT.md) and [picnic area](picnic.json) separate survey positions from design assumptions. Three wave racks stand on 44.06 m² of concrete next to 69.20 m² of modeled SWALK 7330. The 2011 proposal is evidence of design intent. A 2024 event photo supports a paved bike area and at least five red tables. Rack installation details, individual table placements and one adjusted tree position are estimates.
- The [school photographs](SOURCES.md) inform the [front classroom colors](../../src/wildwood-doors.json). Three colors have strong evidence. Two are estimates. Nine classroom windows previously had visible brick intersections. The 24 front panes now pass 3,072 clearance probes with a minimum gap of about 52 mm. The school still has 89 classroom panes and 46 other glazed openings. The classroom displays and lighting are visual treatments. There is no interior level.

## Native evidence

[Compare the flag and path](../../output/wildwood-final-pairs/wild-flag.png) · [Return lane](../../output/wildwood-final-pairs/wild-return.png) · [Bike pad](../../output/wildwood-final-compare/bike-pad.png) · [Classroom glass](../../output/wildwood-final-compare/classroom-east.png) · [East curve](../../output/wildwood-final-compare/wild-coupe-2.png) · [Mist](../../output/wildwood-final-school/wild-mist.png)

The five loop views and bicycle comparison use Grove as the control. Glass and bend comparisons use labeled intermediate Wildwood builds. [The pack report](../../output/wildwood-release-pack/scope.json) compares every world cell and the other campuses against Grove. It preserves 32,697 of 32,700 cells byte for byte. The three changed cells retain 20,693 previous faces. A 1,012-face stationary bus was removed after hash verification. There are 1,811 additional world surface faces. The campus mesh, separate from those cells, grew from 38,335 to 57,439 faces.

The [walking test](../../output/wildwood-final-film/run.txt) exits at the normal stop, sets one initial mark and uses movement keys through the ordinary update loop. It covers 80.632 m, passes the pole on both sides and checks the four closed doors. Peak vertical step was 20.8 mm. The [continuous excerpt](../../output/wildwood-final-film/clip.json) uses frames 381–1084 and stops at the rightmost green door. The later still named wild-door shows blue. The avatar briefly turns sideways at the start. The two lateral corrections show quick pivots and some foot slip.

The [driving test](../../output/wildwood-final-drive/run.txt) uses A* to select waypoints. Throttle, braking and steering inputs move the cars through the normal motor, with cruise off. Both directions total 454.62 m. The tire columns in both CSVs show four contacts in 2,204 moving samples. Maximum lateral distance to lane 2277 was 0.45 m. The [independent keyboard replay](../../output/wildwood-final-wheels/run.txt) covers another 135.75 m. All of these are controlled, offscreen 1920 × 1080 Metal tests, without the HUD. Encoded playback speed is unrelated to foreground frame rate. A live drive with HUD, GPU timing and wall intervals is still needed.

The [comparison with Grove](../../output/wildwood-release-pack/retained.json) covers 62 Cherry Lane views and 27 at Village Park. Of the Cherry Lane views, 51 were pixel-identical. At most two pixels per remaining frame differed by more than 16 in any color channel. This is a preservation test. It does not establish fidelity to today's properties.

## Remaining work

The [edge comparison](../../output/wildwood-audit/final-edge.json) measures the same 1,236 image columns along the bend at the same coupe position. At 16, 32 and 64 pixel radii the median deviations fell from 0.51, 1.24 and 1.59 to 0.21, 0.46 and 1.10 pixels. The 95th percentiles changed from 2.25, 7.48 and 10.42 to 4.13, 5.00 and 5.77. Small jagged edges remain. [The extreme zoom test](../../output/wildwood-final-ground/wood-seam-far.png) exposes a sharp texture transition while the curb stays registered. Shallow viewing angles still make distant paint break up.

The west walkway has a dark patch at its meeting with the older maple and hall paths. The [survey overlap audit](../../output/wildwood-release-pack/west-gaps.json) measures 21.30 m² of the old path above the new connector, with 3–46 mm of vertical separation. Another 77.72 m² of the selected 2009 SWALK 7330 excerpt lacks both asphalt walk materials within cell (0,2), including 43.78 m² on the classroom side. Ground tint and other surface materials are outside this measurement. Retain the original route probes when adjusting the join. The branch beside the classrooms, planted edges, the verge near the tables, crossing signs and portions of the outer walk still need field evidence or implementation. Table supports cast faint contact shadows. Repetitive lawn and foliage, faceted lamps and pointed dark reflections in the entrance glass remain visible.

## Reproduce

Use the checked source version and local cached survey inputs. Keep Grove and Wildwood intact. A new candidate needs a fresh name, an unused capture key for each mode and a separate report directory. Run one player or editor at a time. The wrappers use isolated progress.

```sh
app='Amherst Wildwood.app'
key="review-$(date -u +%Y%m%dT%H%M%SZ)"
bash scripts/wildwood/check.sh "output/$key-pack" "$app"
npm run check:map
npm run check:properties
npm run check:streets
PARK_PLAYER="$app" npm run check:park -- "output/park-$key"
for mode in views bikes classroom ground drive school 175 houses street film
do
    bash scripts/wildwood/run.sh "$app" "$key-$mode" "$mode" || exit 1
done
python3 scripts/wildwood/encode.py "output/$key-film" output/wildwood-step-walk
node scripts/wildwood/pairs.mjs "output/$key-pairs" "output/$key-views"
node scripts/wildwood/compare.mjs "output/$key-compare" "output/$key-bikes" "output/$key-classroom" "output/$key-drive"
node scripts/wildwood/check-render.mjs "output/$key-ground"
node scripts/wildwood/check-edge.mjs output/wildwood-study-drive "output/$key-drive"
bash scripts/exit-court/grove-run.sh "$app" "$key-grove" main
node scripts/exit-court/check-render.mjs "output/$key-grove"
bash scripts/pavement/replay.sh "$app" "$key-wheels"
node scripts/wildwood/retained.mjs output/grove-final "output/$key"
.cache/alignment/tools/bin/python -IB scripts/wildwood/audit-west.py
```

The release snapshot includes the checked route graphs, paint and complete native pack. To regenerate the school from matching route and road inputs, run Node on scripts/architecture.mjs, scripts/public-walks.mjs, scripts/storefront-shells.mjs and scripts/campuses.mjs in that order in a separate working copy. Use the [two-page survey](GROUND.md) on a trial player before accepting a new distant texture. The [atlas report](../../output/wildwood-audit/final-atlas.json) covers 7,526 active samples and 22 JPEG blocks. Build a new local signed candidate with `bash scripts/next-court/build.sh NEW_NAME`. Always check the actual packaged data.

The site survey, road and car placement, grounds, environment art, glazing, performance and QA reviews were separate assignments. The integrator alone rebuilt the shared data, signed the player and ran the native tests. Keep the signed release and its source snapshot as controls for the next pass.
