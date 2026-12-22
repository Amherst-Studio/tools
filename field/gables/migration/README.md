# Moving from Gables to Hawthorn

The signed Gables release uses the same map and BFR1 payload as Bend. Keep both applications and their snapshots. Apply the review patches only when integrating the new property. The Gables study does not replace either release.

## Parcel contract

State record `117164_906002` at (723.7, −1126.1), plot 87, Cherry packet 8, town structure 4591, kit 33. Retain the two historical parts and original 1090 ring in `src/loop-roofs.json` and `src/loopfront.json`. The active overrides come from `scripts/field/stroll/next/roof/candidate.json` and `scripts/field/bend/lot.json` through `lot/register-yard.patch`. Surveyed outline and the fitted facade details have different provenance.

* Only cell `5,-8` replaces wall rows 4 and 5 with a 22-corner ring, two fitted 7741 rails and the 4700 lamp. Keep all labels, retained instance transforms, terrain and street mesh. Update downstream byte offsets exactly as in the cell proof.
* In Cherry replace [174614,186078) by [174614,209985). Keep the original anchors, exactly +23,907 downstream offsets, and every pre-existing non-owner face byte. Drive 1090 is 217 faces and walk 2454 is 46. The 22 tagged caps require contact registration before render transfers.
* Apply `migration/architecture.patch` with the registration. The wider garage apron needs 39 additional asphalt exclusions and 12 border copies over pages 4,−8 and 5,−8. Keep all 930 existing samples including 14 outside the revised filter. Leave red, high green, blue and alpha alone. Do not mask the entire private path. `migration/masks.mjs --check .` verifies the two exact files.
* Apply `migration/lawns.patch` to the shared PCI2 writer. `check-lawns.mjs` compares all 290 regenerated page inputs against the Bend generator. Rebuilding without this patch changes 3,744 more samples on 4,−8 and 2,225 on 5,−8. Keep the signed `surface.bin` untouched. Four older shared pages already differ from their generators, a separate issue from this refit.
* Keep the unmodified study pack for BDL1, BFR2, step and distance checks. Its raw hash starts `dff0e780`. The reviewed finish starts `9110369b`. After the roof pass run `node scripts/field/gables/migration/finish.mjs --study "$dir"` on the staged pair. The installed form omits arguments. Both forms independently reconstruct the 231 changed roof V words and recover the original hash in memory.

## Acceptance and archive

| Gate | Required action |
|---|---|
| `check:map` | Apply `migration/loop.patch` and `contact/check.patch`. The old tests expect two rectangular wings, the old driveway total and 7741 proxy floors. Keep scenery, packet ownership, woodland, registration and asphalt tests. |
| `check:properties` | `migration/gates.patch` retains the archived two-box and full Eastbank suffix proofs against Bend. Then it checks exact 4591 replacement spans, both masks, the new ring, deck, drive and orchard against current files. |
| `check:streets`, grove and neighboring homes | No baseline changes. Road 717 and 4,−8 asphalt, the grove at Z cell −3, the house registry, HSE1, SIL1 and other roof labels are retained. Historical Eastbank and Streetside tests already pass explicit archive roots. |
| `check:bend` and `check:gables` | `gates.patch` directs BFR1, leaf, private paving, source study, distance and horizon checks to the signed inputs, retaining the original camera captures. |
| `check:park` | Keep the Gables line. Freeze its checker first, then append the actual live `scripts/field/hawthorn/check.py` release gate. Do not treat an archive-only pass as a candidate pass. Keep the optional installed-stream comparison. |

After independent verification of `.source-versions/gables-release-01`, pass its approved manifest digest to the generator. It prints a diff without changing the checkout. Inspect before applying alongside `gates.patch`.

```sh
python3 -IB scripts/field/gables/migration/freeze.py "$approved_gables_manifest_sha"
```

Use the established Gables study for source and packed rehearsal before editing the live generators. The isolated checks do not establish signed player behavior, visibility, camera clearance or timing. Rerun the native player controls for Hawthorn after packaging.
