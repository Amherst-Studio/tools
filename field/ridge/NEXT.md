# Next Cherry Lane correction

Prioritize **117144_905893, town building 4571**. Its anchor (705.4, −1016.6) is 43.4 m east of the 175 anchor. It faces the south edge of the circle. No street number is inferred. Keep both houses at their existing anchors.

## What the current game misses

* Two packed wall boxes in cell 4,−8 cover 2.2415 m² of private walk 2427 and 0.9055 m of centerline 4285. Cherry.bytes material −17 covers 10.887 of 13.129 m² of the town polygon. Nine of ten 2015 laser hits in the blocked area are within 1 m of site grade.
* The centerline starts at driveway 1078 near (701.723, −1021.419) and turns toward the facade at (709.126, −1021.047). The current step is 4.04 m from that endpoint. Some distance is stair depth. Use the centerline to locate the doorway axis and fit the step separately.
* The boxes overlap 5.953 m² of recorded asphalt. Of that area 4.898 m² lacks paving. Restore the sill area with the shell. Preserve the road lip, parked model 46 at (696.646, −1025.926), retaining wall 1294 and 175's separate drive 1077.

## Registration and checks

Building 4571 gives yaw 2.967130 radians, a +3.586° adjustment. In this frame the main front is v=3.732, garage v=3.130 and entrance axis u=−4.441. Preserve the two slightly different offsets at their junction. Main ridge v=−0.848, peak +8.697 m. Garage ridge v=−0.871, peak +5.258 m. Fit the actual polygons, including the offset, at every draw distance.

Deck 6009 currently fits the old house. Reusing its current floor coordinates after adjusting the shell would place 6.74 m² inside the new building. Restore its recorded edge (708.200, −1011.557) to (712.844, −1012.376) with its own rails, steps, contacts and furnishings. Check scripts/orchard-decks.mjs and the deck6009 camera. Preserve all other eight loop houses, yard details, hoop, vehicles, the street graph and Ridgeline. Freeze the current signature baseline before changing scripts/neighborhood-survey.py, scripts/loopfront.py or the mesh builder.

## Other candidates

* For the largest single blocked walk length, 116568_906400 at (123.3, −1516.9) currently obstructs 5.01 m of centerline 2350. Building 3779 has **two** mapped approaches from drive 1027. The game links 2122 only. Recheck 2117 before choosing an entry.
* Immediately south of Ridgeline, 116925_906183 obstructs 1.30 m of centerline 2887 at walk 2024. Preserve deck 6029 and stair records 7752 and 7754. The mixed roof and grade returns there require a separate wall survey.

## Evidence

[2009 landbase](https://www.arcgis.com/home/item.html?id=8ac63f8b93674729b2c7c0a3bb53ac39), © Town of Amherst, University of Massachusetts Amherst and Infotech Enterprises Ltd., [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), projected through scripts/amherst_2009.py. USGS 3DEP orchard.npy, class 1 last returns above +2.5 m. Linear fits on opposite pitches withheld each fifth 50 cm v-band. On the common samples, median residual improved from 149 to 46 mm for the main roof (124 points) and 88 to 36 mm for the garage (55 points). [Spring 2025 orthophotography](https://www.mass.gov/info-details/massgis-data-2025-aerial-imagery), level 19 tiles 156548–156549 / 193839–193840, supports distinct main and garage masses. It cannot resolve the exact entrance, trim, materials or tread count.
