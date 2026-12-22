# Wildwood west bicycle racks

## Design evidence

The [2011 proposal, sheet 6](https://www.amherstma.gov/DocumentCenter/View/4985#page=6) identifies three racks on a common concrete pad. [Sheet 16](https://www.amherstma.gov/DocumentCenter/View/4985#page=16) depicts four high bends alternating with three low bends and two embedded ends per rack. It specifies Schedule 40 steel pipe at least 2.375 inches outside diameter, nominal wall thickness 0.154 inches, overall width 72–90 inches and height 34–38 inches. The drawing is labeled N.T.S.

[Kurt Bahneman’s 2024 photograph published by The Amherst Current](https://theamherstcurrent.org/2024/11/01/amherst-elementary-students-pedaled-to-school-to-celebrate-walk-bike-roll-day/) supports the use of a concrete bicycle parking area at Wildwood. Bicycles obscure the hardware. The count and detailed forms follow the proposal. Actual installation dimensions, present condition and finish are unverified.

## Authored assumptions

Each new mesh uses one continuous steel tube with an exterior diameter of 60.325 mm, 90-inch outside span and 36-inch nominal height. The centerline is 2.225675 m between feet. The height is relative to the average of the two surveyed pad elevations provided to the generator. Equal return radii, 3-inch nominal bottom opening, muted zinc-colored finish, contact collars and 160 mm buried end allowance are visual choices. The exterior is closed below ground. Internal steel thickness is unnecessary because no cut ends are exposed. The site supplies all locations and elevations. There are no copied image materials.

## API

Supply exactly three [u, v, angle] placements in the Wildwood frame, meters and radians. Each angle rotates the rack's long axis from positive U toward positive V. The slab function receives world east and south meters and returns absolute top Y. Include the actual concrete surface offset once.

- `bikeRacks(model, frame, placements, top)` resets the model frame, writes 4,212 triangles in world coordinates and returns world end contacts, peak elevations and trough elevations.
- `bikeRackSolids(frame, placements)` returns three [east, south, width, depth, angle, []] colliders. Each follows its rack's full span including collars. Width is 2.371675 m and depth is 0.146 m.
- `node scripts/wildwood/check-kit.mjs` exercises a sloping synthetic slab fixture. Its origin and placements carry no geographic meaning.
- `checkKit(frame, placements, top, inside)` in check-kit.mjs validates real placements. The optional inside(east, south) predicate checks every vertex against the pad. The test uses Float32 vertices, counts the bends and verifies continuous tube winding and closed ends, nominal diameter, cover, height, slab clearance and flush collars.
