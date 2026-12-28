# Country road edges

This optional step follows the junction repair. It reads a repaired stage once
and writes a separate candidate for the next map pack. Never feed a country
stage back as the repaired source. The regular bake keeps its existing behavior
unless the operator passes `--country-curbs` to `finish.py`.

## Reproduce

Use the same GAME and SOURCE as the carriageway checks, with the matching
survey, street protection file, fitted drive squares and lanes. Use Python 3.12
with NumPy and Shapely 2.1+ (GEOS 3.12+). Set C to the carriageway script
directory, BASE to the repaired stage and OUT to a new directory.
WORKSPACE can supply the street inputs when SOURCE is a minimal survey checkout.

```sh
python -B "$C/test_country_curbs.py"
python -B "$C/country_curbs.py" "$BASE" --out "$OUT" --workspace "$WORKSPACE"
python -B "$C/curb_views.py" "$BASE" "$OUT" "$VIEWS"
```

The candidate contains world, index, paint, paint suppression, rules and lamp
files. The local check outputs stay outside the game. Keep the matching
edgefix input. No Unity player or full world rebuild is needed for this check.

## Inputs

The source is the [MassDOT road inventory](https://www.mass.gov/info-details/massgis-data-massachusetts-department-of-transportation-massdot-roads)
and its [data dictionary](https://www.mass.gov/doc/road-inventory-data-dictionary/download).
The road match follows the existing width survey. Each route uses its dominant
matched state arc. Inventory changes within a single long route are therefore
not resolved individually. The side flags refer to route order after reversing
18 one-sided matches. Map z increases south. The baked input stores numeric
indices, the unknown controls and a route digest. A different route digest
stops the pass.

To reproduce the import, also install pyogrio and pyproj. ORIGINAL is the
pre-alignment route file used in the width match, CURRENT is the released
route file, MATCHES is the width survey's state JSON, and DATABASE is the
road geodatabase with EOTROADS_ARC in EPSG 26986.

```sh
python -B "$C/curb_inventory.py" "$ORIGINAL" "$CURRENT" "$MATCHES" "$DATABASE" "$NEW_INVENTORY"
```

## Geometry and checks

- Only intact procedural stone panels with the four expected atlas intervals
  qualify for removal. Preserve custom work, protected streets, layered roads,
  unrecorded edges and clipped repairs. Ease the removed end of a retained
  run into the existing ground over 3.5 m.
- The renderer draws a separate type 3 shoulder strip 50 mm above grade.
  Suppress its records on matched edges in the same list used by PaintClean.
  Preserve the pavement surface, flat inner border, lane markings and all
  byte offsets. Flat edges expose the existing ground, including grass,
  gravel, drives and walks.
- Fit new stone only on a required side. Check road envelopes, driveway
  polygons, crossings and retained geometry. Leave gaps at access points.
  Both ends of a ramp pair must reach grade within 1 mm to be counted as
  an intentional level opening by the gap check.
- Measure at the midpoint of intervals up to 0.5 m, weighted by their length.
  Sample both sides from 0.4 m inside to 1.35 m beyond the released edge.
  Test positive-length intersections with upward stone faces after applying
  the near-road Kerb17 lift to vertices. Count 30–250 mm above the terrain at
  the clipped chord midpoint. Count active type 3 strips separately.
  A road is flagged if any sample has an unwanted raised edge.
- Both the stone-only and combined checks require 95% paired-side agreement
  over all recorded length. Junctions, driveways, taper ends and protected
  exceptions stay in the denominator. Unrecorded control samples must match
  on each side before and after. Check changed packets against the existing
  raised-overlap and junction tests before selecting the candidate.
- Drawings read the packets back in route order. They omit scene objects,
  vegetation and textures. They cannot establish walking or vehicle behavior.
  Run those tests on the next integrated player before closing the issue.
