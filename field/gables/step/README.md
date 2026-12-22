# Walking contacts for study 4591

This directory is an offline study for a replacement Cherry packet. Leave the current player's reader, packet guards and Unity resources together until the new shell, paving, deck retirement, terrain owners and collision records can ship together.

## Reproduce

Start in the repository root. Use the project's GIS Python with NumPy and Shapely, and Node on PATH. The first argument is the **candidate** Resources directory containing Cherry.bytes, LoopPackets.bytes and LoopPlants.json. The second is a writable scratch directory for generated test files. Use separate directories for concurrent runs.

```sh
python3 -IB scripts/field/gables/step/check-step.py "$candidate_resources" "$scratch"
```

The runner invokes the installed Roslyn compiler and .NET host against UnityEngine.CoreModule and the exact GablesStep.cs in this directory. The default tools are those bundled with 6000.7.0f1 on macOS. For another installation, set AMHERST_DOTNET_TOOLS to its Contents/Resources/Scripting directory. No editor, player or GPU is used. The script writes a packet copy, an assembly, its runtime config and a link to the locally installed managed library into the scratch directory. The library is used locally and should not be distributed with the study.

## Scope

* Read the actual LCH1 packet runs for slot 8. Keep 217 DRIVEWAY 1090 faces on −2, 46 PWALK 2454 faces on −17 and 22 cap faces on −30. Keep the same contacts across the x=720 ownership change. The rendered ground and the asphalt rise by the existing amounts.
* Follow the paired cap edges as packed. There are nine rear treads and an upper landing at 7741, plus the single front stoop. The first rear tread meets ground. The front stoop meets the path beneath it. A 135 mm band centered on each nose eases the root height. Actual tread and landing centers stay at the signed heights. The reader keeps 855 vertices and 11 edge records, 10,524 bytes of payload before allocation overhead. There is no per-query collection or mesh construction.
* Require the old 7741 box floors and rails to be absent. Recheck the 11 new probes and feed the previous 48 unrelated probe heights through this reader to detect interference. This checks preservation of their inputs. It does not rerun those other properties' collision systems.
* Probe all 285 triangle centers plus both x=720 seams. Sweep the entry along the surveyed 6409 path and approach the rear stairs from their toe. Sweep each in both directions on the centerline and 190 mm either side, at 3 mm spacing and the game's 30 Hz walk and run distances. Check clearances to the study wall, two rails and LIGHT 4700 using the supplied static footprints.

The trial with Cherry SHA-256 `dff0e78090f40c38704403cfc781fd39c9dfc5b487c143dd0c2a08fe8c86e6bc` passed 18,554 positions. The least distance to a static obstacle was 316 mm, leaving 76 mm beyond the 240 mm player radius. At 1.63 m/s and 30 Hz, the largest vertical change was 65.3 mm at the front and 75.0 mm at the rear, rounded up. This is a geometric test, without a rendered avatar, foot IK or a frame-time measurement.

## Future integration

The two hunks in hooks.patch belong in Neighborhood.cs only with the new packet. The first takes a private copy from the original face stream before the render transfers, including TakeBendHouse. The second applies that surface in WalkLift after EastSurface. The existing signed Bend packet must continue to reject the new counts until the other registrations move. After integration, replace the scratch caller with the normal player, test both approaches including rail contact and retreat, verify body and camera clearance under the canopy, and inspect visible feet on the new treads. Recheck the separate 1090 and 2454 seam closures under mixed terrain owners.
