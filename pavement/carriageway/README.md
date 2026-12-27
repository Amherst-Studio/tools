# Carriageway checks

Run the usual bake from the workspace. The last step of valley-forest runs finish.py. Set PYTHON to Python 3.11+ with NumPy, GEOS 3.12+ and optionally Pillow for rendering. Set GEOS_DLL to an absolute C library path if necessary. Use matching paint.bin, edgefix.bin and paintfix.bin.

To audit an existing build without installing anything, set GAME and SOURCE to the Unity and source checkout roots. Run the commands in a writable staging directory using the full path to the patched scripts/pavement/carriageway directory.

    python -B complete3.py path/to/stage --check-only
    python -B complete3.py path/to/stage --out fixed --views
    python -B complete3.py fixed --check-only

The stage contains world.bin, index.bin and paintfix.bin. Include paint.bin when it differs from the base game. The base game supplies the unchanged routes, edgefix and elevation files. The Roads profile and paint index must match. Check-only writes places-check.csv and fails on conflicts. The standalone repair expects the previous large slab and prop pass already applied. For a full source bake use finish.py, which also applies the original clearance and fixture checks. Only --install publishes the staged files.

One place groups witnesses of the same kind within five metres, transitively. Junction clusters can cover separate mouths of a single junction. Results describe the tested geometry. The tests use road graph mouths, short one-way roundabout splitters, stroke widths and paired survey rails. The shoulder test covers paint kinds 2 and 3 against the 40 cm inset. The mesh checks include detached low risers and misplaced drain models. Check for clipped panels and opposing transverse seams up to 10.1 metres apart with stricter alignment beyond eight metres, rejecting intersecting roads, mapped drives and occupied paving. Preserve one closed surveyed median only after checking its rim, fill and lane clearance.

Replacement graphics reuse existing 13-byte records in the same packets. Keep paint.bin together with paintfix.bin. The edgefix list, packet offsets, world metadata, traffic paths and ground pages are unchanged. The diagnostic plates use material colors, the ground distance pages, terrain, triangle heights, Kerb17 lift, and the two active paint suppression lists. They omit dynamic objects, shaders and traffic.

The junction test preserves two-leg changes of name or width. For three legs, check directions, route identity and outward tangents. The paired legs must be within 50 degrees of each other and within 35 degrees of the continuation. Keep junction clearance at mapped signals and crossings within six metres, at circles and on short rotary connectors. The University taper uses the original quantized caps on road 4839. Bake from the original matched inputs because an already suppressed packet cannot supply the missing stripes.

## Flat mouth check

With the same GAME and SOURCE, run python -B flat5.py STAGE to reject
flat conflicts, or append --repair to update a round-four staging copy
and read it back. The normal complete3.py bake and check include this gate.
The repair collapses suppressed triangles in place as PaintClean does.
Retain both lists and always use original source packets for a fresh bake.

Use the asphalt distance pages at the triangle centroid and twelve points
0.92 m away around it. Check shoulder pairs at real junctions and service
entrances. At service roads only interrupt a parallel white edge stripe
over a transverse branch. Retain through paint near divided transitions.
The existing scan3 gate handles general junction lane paint. Survey-specific
cuts cover the University throat and the Russell crosswalk returns.
