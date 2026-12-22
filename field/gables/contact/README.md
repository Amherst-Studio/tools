# Gables stair 7741

Staged on the Bend release for property 4591. The town plot and lidar fit are documented in `scripts/field/bend/SHELL.md`. Ten horizontal caps and rail placement are modeled from the four surveyed boundary points. The exact pitch is a design fit.

## Integration

Apply `../lot/deck.patch`, `radius.patch` and `check.patch` with the staged 4591 house registration. Keep the `landing(site)` and `boards(...)` calls in Cherry. The former returns null for 4591. The latter records the descending centerline in `lots.stairs`. None of the nine old platform boxes or six old rail boxes are emitted. Preserve all other IDs and regenerate LoopPlants in the same pass as Cherry. Only the 7741 probe record, rails and floors changed in the staged LoopPlants comparison.

The two rail boxes belong to the world tile alongside the concave wall and path lamp. The world patch enables player radius checks on the 22-vertex wall. The player also needs the separate Gables surface reader before render transfers. Without it the 20 signed −30 stair triangles provide no walk support. Register the −30 entry landing separately. Regenerate cell 5,−8 through the normal map pipeline. Run `node scripts/check-orchard.mjs` directly against the final game data, then native PineCheck and a walk in both directions.

## Reproduce the staging check

Run `bash scripts/field/gables/stage.sh stair-study` from the project root with a fresh key. It generates the 4591 trial in a new cache directory. The first route check uses an independent edit of the existing site records in memory. The second uses the emitted compressed cell and the original eight neighboring packets.

At the time of testing, the candidate Cherry SHA-256 began with `dff0e78090f4` and LoopPlants with `85b3c1a4089d`. The 43 retained floor rows, 68 rails, seven other flight records and all non-stair content matched Bend. The all-yard guard ran 1,989 samples across eight routes. The 7741 sweep ran 6,400 checks in both directions, at lateral offsets 0, ±.14 and ±.24 m, spaced at most 4 mm apart. Minimum obstacle clearance was .26644 m for a .24 m walking radius, maximum vertical interval .18601 m and toe rise .141–.185 m. The old rail boxes alone would have obstructed 1,390 samples. This is a packed contact test before any player easing.
