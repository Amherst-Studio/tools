# Isolated 4591 rehearsal

Copy `assemble4591.mjs`, `register-yard.patch`, `deck.patch`, and `check-registration.py` into the same directory. Keep the Bend generator checkout, the matching project caches, the signed Bend reference, and the existing Node 22.23.3 and alignment Python installations. Run from the project root with a new output folder under `.cache`. The output folder's parent must exist.

```sh
export PATH="$HOME/.nvm/versions/node/v22.23.3/bin:$PATH"
node scripts/field/gables/lot/assemble4591.mjs .cache/gables-rehearsal-01
```

This uses the original writers in memory. The door and garden painter, envelope and entries, refitted drive and shared lawn adopt the registered site. The second patch replaces the old deck 7741 with the surveyed rear flight and its probe path. Both changes are scoped by the structure ID and state record. Every patch hunk must match its original location. Native world inputs, terrain and signed controls are read directly. No editor or app runs.

Only five files go into the new `Unity/Assets/Resources` under the chosen output folder. The generator checks every byte digest before writing and refuses existing paths. It runs the signed envelope and registration tests after writing. A repeat requires another empty destination path.

| Asset | Expected output |
| --- | --- |
| Cherry.bytes | 314,039 triangles. 35,371 belong to the refitted property, including driveway and garden. |
| LoopPackets.bytes | All 10 owner streams cover exactly once. The 4591 property starts the first run of owner 8. |
| LoopPlants.json | Same 144 plants and five cars. Nine old rectangular floors and six rail proxies retired. The 7741 route now has 11 probes. |
| YardSurface.bytes | The exact 22-corner foundation drives the shadow. 10,293 pixels change in RGB. Mowing alpha stays identical. |
| East.bytes | Identical to the frozen release. |

Face intervals are zero-based, excluding the upper endpoint.

| Part | Start | End |
| --- | ---: | ---: |
| Roof, walls and service stair | 174614 | 190734 |
| Glazing, trim and gutters | 190734 | 202530 |
| Front and garage doors, entry cap and lamp | 202530 | 203744 |
| Driveway 1090 | 203744 | 203961 |
| PWALK 2454 | 205609 | 205655 |
| PWALK side faces | 205655 | 205707 |
| Property with finished garden and weathering | 174614 | 209985 |

The route, public intersections and the other eight homes remain untouched. All 278,668 triangles outside the property retain their exact position and color bytes. The fitted guide keeps car 49 and the established mail and planting seeds. The house polygon, two service rail contacts and lamp 4700 register in memory as four solids. This script does not serialize the shared world, BFR/leaf transfers, distant replacement, or player contact logic. Build and test those in the review branch before any release. The standalone pack cannot be dropped into the old player.
