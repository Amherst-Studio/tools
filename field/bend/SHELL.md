# Structure 4591, northeast bend of Cherry Lane

Town record 4591 corresponds to 117164_906002. This is a neighbor of 175. The house keeps the (723.7, −20.45, −1126.1) anchor. The 22 original perimeter vertices fix its walls and its concave contact. The new yaw is 0.67206225185 radians. The garage follows its own measured wall at 0.67204807696. See the [record and original conflict](../stroll/next/README.md) and [reproducible roof study](../stroll/next/roof/README.md) for provenance, limitations and the earlier packed comparison.

## What the mesh represents

The [roof envelope](../stroll/next/roof/candidate.json) supplies 14 pitches and the stack top. Six ridge lines and six valleys join the roofs. The lower front gable carries the shingle courses of the upper left slope across their shared seam. The short returns underneath the overlapping pitches extend to the support walls. Fascias follow the exposed edges and are mitred at shared ends. The two exposed roof slopes beside the stack meet its sides with folded flashing. No added flues, photovoltaic panels or procedural dormers are assumed.

At 1,245 common laser points, the analytic envelope reduced the median vertical error from 366 to 65 mm. The front gable step still had seven large residuals among 33 common samples. The eave ends, hidden wall positions, opening sizes and placement apart from the entrance axes, exterior finishes and trim remain interpretations. The measured stack projection is represented in masonry.

The shell follows all 32 perimeter and 16 raised wall spans. Each of 39 openings has a cutout and a 163 mm deep reveal. Exterior finishes use the previous paint swatch 0, 151 mm courses with a 20 mm projecting lip, and cream trim. The siding is slot −1, slate −10, brick −15 and rear tread contacts −30. The entry and sash modules supply leaves, windows, lamps and gutters. They call their own frames. Keep the shell, entry and sash generators separate within this parcel.

## Rear service flight

The bounds of STRUCTURES 7741 fix all four corners. Positions in metres are local U,V and heights are relative to the house datum. The 2015 orchard laser extract has class 1 points (5.870, −8.921, +0.810) and (5.777, −8.932, +0.830). They support a top landing near +0.82. The lower outer corners have frozen game grades of −1.071 and −0.961. Nine treads and a wider upper landing are a fit to this rise, with cap elevations from −0.854 to +0.820 at 186 mm intervals. These are modeled steps, not an as-built stair survey.

Use the visible −30 top faces as the contact surface. The stair axis travels from about (3.405, −8.908) to (6.165, −8.871) along +U. Two separate rail contacts leave at least 0.506 m each side of the sampled centerline. The concave building contact comes first and lamp 4700 last. The 96 cm wide door at wall 21 is centered on the landing.

## Checks

Run from the repository root with Node 22.

```sh
node scripts/field/bend/check-shell.mjs
# Future pack only. Bend retains the earlier house and will fail this additional check.
# node scripts/field/bend/check-shell.mjs Unity/Assets/Resources/Cherry.bytes
```

The first command checks the geometry at full and reduced detail without writing game files. It validates surveyed nodes, rail clearance, cap registration, signed slate and soffit faces, UV continuity, aperture clearance from cladding, winding, degeneracy and duplicates. The second additionally requires the exact full-detail position and color arrays to occur at corresponding offsets of the supplied packed file. Use it on the intended new pack. These tests do not establish player camera or frame-rate acceptance.

The source survey is [Amherst's 2009 landbase](https://www.arcgis.com/home/item.html?id=8ac63f8b93674729b2c7c0a3bb53ac39), © Town of Amherst, University of Massachusetts Amherst and Infotech Enterprises Ltd., [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), projected, clipped and modeled here. Height evidence comes from the [USGS 3DEP](https://www.usgs.gov/3d-elevation-program/) 2015 orchard extract.
