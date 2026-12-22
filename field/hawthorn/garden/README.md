# Garden continuity proposal

Native Gables still removes the two flower beds and one low stone wall at the original 795 m Cherry prop radius. Their material is RGB swatch slot 0 (`fronts[0]`, the walls atlas). The triangles remain in the general Cherry renderer after its existing leaves, paths, stones and house partitions. `Neighborhood.MakeLoop` attaches that renderer to `cherry.transform`. Its parent is disabled at the cutoff. The additional garden instances from `LoopPlants` follow the active world cells and are outside these three changes.

The proposed `GablesGarden.cs` and one-line `hooks.patch` are staged only. No Unity player has executed this proposal. Graphical acceptance of the candidate and the memory estimate below require a fresh player.

## Evidence from signed Gables

Two front views straddle the cutoff at 794.9 to 795.1 m. The rear deck angle approaches in reverse. All frames are the unchanged 1920 × 1080 Metal captures. The masks are the union of the source triangles' projected centres of screen pixels in the two poses. No colours are used to select pixels. Occlusion and antialiasing can affect a mask. “Changed” counts pixels where the largest 8-bit channel delta exceeds 15. “Return” repeats the first pose exactly.

| View | Pixel bounds inclusive | Mask | Changed | Return |
| --- | --- | ---: | ---: | ---: |
| gables-4-front | 895–1552, 772–906 | 13,134 | 9,726 (74.05%) | 611 |
| gables-6-front | 957–1514, 723–968 | 13,555 | 9,791 (72.23%) | 459 |
| gables-7-deck | 1026–1221, 857–956 | 3,465 | 3,451 (99.60%) | 0 |

Tests use the old source under `.source-versions/bend-release-01`. The three relevant packet streams are identical to Gables. Inspect the existing player captures in `output/gables-release-front` and `output/gables-release-deck`.

## Transfer table

Each number is a zero-based triangle index. “Packed” follows both `TransferBendLeaves` and `TakeBendHouse`. The decoder must use the packed column. Raw indices are diagnostic only.

| Packet | Site record | Source | Original global | Original packet | Minus leaves | Packed | Count |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| 4 | 117054_905929 | foundation | 122920 | 5735 | 5735 | 2180 | 2514 |
| 4 | 117054_905929 | path | 261282 | 21034 | 17298 | 8623 | 516 |
| 4 | 117054_905929 | perennials | 282474 | 22330 | 18594 | 9919 | 2288 |
| 6 | 117026_905962 | foundation | 152817 | 4994 | 4994 | 1944 | 3120 |
| 6 | 117026_905962 | path | 260250 | 13391 | 13391 | 7291 | 516 |
| 6 | 117026_905962 | perennials | 278350 | 14615 | 14615 | 8515 | 2036 |
| 7 | 117181_905945 | wall 1989 | 276934 | 22512 | 14310 | 7048 | 816 |

- Foundation spans are from `scripts/hillside.mjs` calling `border` in `scripts/door-yard.mjs`. Path hydrangeas use `pathBorders` in the same file. Perennials and curved wall come from `yardKit` in `scripts/orchard-garden.mjs`. Hosta, hydrangea and stone edging use `scripts/bed-plants.mjs`.
- Packet 4 contains 1,572 hosta, 3,440 hydrangea and 306 edging faces. Packet 6 contains 1,800 hosta, 3,440 hydrangea and 432 edging faces. The 816 wall faces are 17 surveyed segments of WALL 1989 with four twelve-triangle boxes each. Each cap centre is checked against `src/orchard-records.json`. The following 336 faces are WALL 1991 at the front, excluded. Mailboxes, their plants, decks, house walls, fences, roads, sidewalks and other properties retain their old assignments.
- The 4591 rehearsal shifts the later raw ranges by 23,907. All three original packet streams and the relevant BDL1 lists are unchanged. The checker compares every selected packet's input bytes and leaf ownership to the signed original. Run the same checks after any further re-fit.

## Suggested integration

Copy `GablesGarden.cs` to `Unity/Assets/Amherst/`. The companion patch adds one call immediately after `TakeBendHouse` in `Neighborhood.MakeLoop`. Re-run the source manifest guards against the new revision and preserve the prior release gates. The decoder transfers only the originally selected material indices and matching vertices. Existing foreground positions, normals, UVs, winding and live contacts are retained. It adds three independently culled StrollParts for half-cells (8,−15), (8,−16) and (10,−15). Packets 4 and 6 belong to cell (4,−8), packet 7 belongs to (5,−8).

Using the active ground cell for close visibility preserves the original close mesh. Beyond that cell, each part follows the published Horizon grid, its 0.54 m vertical offset, and the existing nine-cell cutoff and view-frustum test. Plain permanent house attachment would leave roots up to 2.127 m above distant ground. Each distant vertex keeps its authored height above the local grade. This can deform the smallest stone edges and leaves on steep coarse terrain, so inspect those renders. All nine grid variations are built once in memory and released through the existing Stroll cleanup. No new mesh pack is needed. Estimated extra resident vertex and index buffers are 10,837,908 bytes for 106,254 far triangles across nine grids. At most 11,806 garden triangles and three draw submissions are visible at once. These are layout estimates excluding driver allocations.

## Commands

Run in the project root. The examples assume the staged tools have been copied together to `scripts/field/hawthorn/garden`.

```sh
d=scripts/field/hawthorn/garden
node "$d/garden.mjs"
node "$d/check-grade.mjs"
node "$d/check-garden.mjs" --control
```

An alternate resources directory is accepted by the first two commands. Both checks also passed with `.cache/gables-rehearse2/Unity/Assets/Resources`, including the rebased BDL1. The offline partition replay preserved every other face in order. All 106,254 alternate faces retained nonzero area. Largest per-vertex offset error against the signed JS terrain was under 0.006 mm.

For the future signed release, capture both original front and deck CSVs, including returns. Supply the fresh output prefix, app suffix without "Amherst " or ".app", and `ground` to select the refitted far rays. The prospective test compares the two camera states, the return and both projected colour distributions against the original with and without the garden. This guards against passing by hiding an object on both sides. Its new-player thresholds have yet to be exercised. This is an example with a placeholder suffix.

```sh
node "$d/check-garden.mjs" output/garden-release Garden ground
```

Also inspect the low Bend road views, an ordinary traversal, wet and dry owner transitions, and close/far house checks. The prior Gables house comparison covers the old packet 8 shell. Any new 4591 needs its own intended-model evidence.
