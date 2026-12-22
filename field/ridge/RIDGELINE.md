# Cherry Lane 4623

This source reconstructs the building at lot index 63, record 116928_906223. It keeps the original geographic anchor at world x 485.9 and z −1345.3. [The measurement packet](setback.json) and [original findings](EVIDENCE.md) describe the historical evidence and limitations. Historic records establish the placement of the frontage. They do not establish a current owner, room layout, precise door depth, or present finish.

## Source and registration

The [2009 landbase](https://www.arcgis.com/home/item.html?id=8ac63f8b93674729b2c7c0a3bb53ac39) is credited to the Town of Amherst, University of Massachusetts Amherst and Infotech Enterprises Ltd., [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Extracted features were reprojected to the game frame and transformed to local axes. Positive v faces Cherry Lane. The three distinct front setbacks in STRUCTURES 4623 separate the garage, a recessed approach at SWALK_CL 2893 and the angular projection. SWALK 2047 meets DRIVEWAY 989 at the existing road-facing end. WALL 1014 and the elevated deck and stair references are retained as separate features in the survey packet. The [2025 orthophotography](https://www.mass.gov/info-details/massgis-data-2025-aerial-imagery) supports this variation in depth through shadow and brightness. The game reuses no aerial photographs.

The original MassGIS state building record and source angle remain in record.priorState. The town footprint is a different reference. Its exact reuse is a construction constraint, not independent validation of a perfect fit. In the old model the five rectangles underlay 14.577 m² of the 43.415 m² private path. The new approach uses the full polygon, a small underlap at the driveway, and the measured centerline as the doorway axis. A 7.194 m² paved wedge along the garage restores the sill. It reuses the earlier triangle vertices within 0.6 mm at the joint. Neither the driveway apron nor the street graph moves.

## Interpreted features

The main roof planes rise from USGS 3DEP laser returns. The largest ridge is about 10.41 m above the site datum. A second ridge, two shed dormers and shallow roof sections over the angular projections follow separate fitted slopes. Three higher clusters above the southern pitch span 89 selected returns. Separate planes meet at v −5.252, 0.106 and 5.893, with median in-sample errors between 21 and 28 mm. These are in-sample fits only. Their boundary extents and trim are inferred. Additional high clusters at opposite ends of the ridge are represented by chimneys. Exposed seams between intersecting planes close with independent vertical sections.

The lower front floor is recessed beneath the surveyed roof. The 30-point collision shape uses the measured footprint except at the stair opening between u 1.10 and 4.40. The open approach has two treads leading onto a landing, with heights 0.55, 0.683 and 0.815 m above datum. The slope produces a varying first rise. Neither the tread count nor the precise recess dimension is a city record. Both the entry and the 4.9 m garage door are artistic choices tied to measured approach geometry. The rear entrance over the deck at u 5.68 is an inference. Siding, lights, sash, doors, color and joinery are original interpretations.

## Verification

From the project root, the source-only geometry test rounds positions through Float32. It checks the 26-point roof outline, surveyed PWALK, asphalt extent, garage sill, lower collision, frontage clearances, step faces and pane heights. It does not replace a packed geometry check, movement run or review of the rendered result.

~~~sh
.cache/alignment/tools/bin/python -IB scripts/field/ridge/check-site.py
~~~

The following commands additionally need the local frozen input, town archive, USGS cache and four level 19 aerial tiles. They compare measurements and geometry input without modifying the game.

~~~sh
.cache/alignment/tools/bin/python -IB scripts/field/ridge/measure.py .source-versions/junction-release-01/src | cmp - scripts/field/ridge/setback.json
.cache/alignment/tools/bin/python -IB scripts/field/ridge/candidate.py .source-versions/junction-release-01/src | cmp - scripts/field/ridge/plan.json
~~~
