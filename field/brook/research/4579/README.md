# Cherry Lane record 117181_905945

This is an isolated proposal for the LindenPond model. The 4579 number identifies an Amherst STRUCTURES feature. It is not a street address.

## Reproduce

Run from the workspace root with Node 22.23.3 on PATH.

```sh
.cache/alignment/tools/bin/python -IB scripts/field/brook/research/4579/diagnose.py
git apply --check scripts/field/brook/research/4579/door-yard.patch
```

The first command reads the frozen .source-versions/linden-pond-01 tile 5,−8, packet 7, original surface grade, planting records and parcel. Its output is saved here as report.json. The second only checks patch applicability. Neither regenerates the map. If a build preserves packet numbering, pass the path of its Cherry.bytes as one additional argument to diagnose.py. It checks the moved vertices to 0.2 mm, all packet-7 swatches exactly and the remaining packet-7 positions exactly. No candidate build has been run here.

## Evidence and limits

The archived scripts/field/stroll/next/plan.json survey is the town's 2009 mapping in the registered game frame. Its PWALK 2437 outline and SWALK_CL 3999 endpoint agree with structure 4579 within mapping roundoff. They do not establish current planting, siding, exact door position, threshold height or tread count. The archived notes' nominal 1.112 m gap is a wall span between a corner and DRIVEWAY 1083. Its center is about 193 mm from the path endpoint. Centering a door solely on that line could land part of its frame inside the corner.

At the actual endpoint the existing house physically occupies the path. Cell row 3 intersects 949 mm of the mapped centerline, rows 1 and 2 intersect none. With an assumed 240 mm personal radius, 2.758 m intersect the expanded envelope. A coarse polygonal buffer gives about 1 mm less. The survey sidewalk overlaps 1.070 m² of current collision. The packed sash and wall extend into the return as well. A collision trim alone would allow crossing through the solid facade. The eight measured shell corners and attached deck should be handled together in a later pass.

The narrow probe is a diagnostic only. It starts 320 mm after the branch, eases off the line to u −3.142, and stops 520 mm short. It stays inside both historical and signed pavement and clear of the conservative projected solid wall, shutter and trim envelope. At 85 stations the retained top lies 36 mm above local terrain. This is neither a replacement path nor an arrival test. No native camera, controller or collision test was run.

## Proposed minimum intervention

Two hosta roots on pavement are unambiguous even without the final facade. Their existing projected crowns cover 0.283 and 0.183 m² of walk, with some overlap. The first crosses 123 mm of 3999. Move these two authored plants onto nearby grass as one pair. Their new position is inferred. The patch uses the precise prior shell gate and shifts the hosta calls only after the original exclusion check. It leaves stamp coordinates, random calls, all existing ground and walk sources, neighboring shrubs, 1083 and the separate 2436 leg alone. An adopted patch would still require regeneration and updated signed geometry guards.

The first original vertex of each plant is its common root. Grade resampling raises those roots 97.0 and 97.9 mm while retaining 60 mm insertion. With the 228 original faces projected as a single conservative hull, the new position clears the current walk by 565 mm, mapped retaining wall 1991 by 363 mm, other packed parcel geometry by 95 mm and the full adjacent simulated leaf cards by 87 mm, including transparent corners. The old garden surface stamp has deliberately been preserved and the result still needs native appearance inspection.
