# Cherry Lane site 63 release checks

The physical property under test is record 116928_906223 in cell (3, −10). Site 63 is its index in the home catalogue. It does not establish the street number.

## Reproduce

Run from the project root after installing this directory’s guard files in scripts/field/ridge. The checks read files and write only to stdout. The partial mode requires the candidate’s world.bin, index.bin, walks.bin, CurbMargins.bytes, Roofscape.bytes and RidgeRoof.bytes in their normal Unity paths. It does not stand in for a signed player run.

~~~sh
p=.cache/alignment/tools/bin/python
c=scripts/field/ridge
"$p" -IB "$c/guard63.py" --baseline
"$p" -IB "$c/guard63.py" --dry
"$p" -IB "$c/guard63.py" --before .source-versions/hearth-release-01 --partial .cache/ridge-run/pack6
"$p" -IB "$c/negative63.py" --after .cache/ridge-run/pack6
"$p" -IB "$c/guard63.py" --before .source-versions/hearth-release-01 --after .
"$p" -IB "$c/negative63.py" --after .
npm run check:properties
npm run check:map
~~~

The dry run calls the real house and draping emitters for one property. Other front-yard objects, the new garden and the actual serialized data require packed verification. `properties.sh` first runs the original Daybreak neighborhood guard against the immutable Hearth snapshot. It then checks installed sources and packed data with the parcel guard. Historical checksums remain unchanged.

## Acceptance boundary

The frozen owner occupies original cell faces [9235,14690) and [24751,24843), distant faces [112,192) and contacts [0,5). The sole additional replacement covers retaining wall 1014 in Hearth faces [27132,28848). Every surrounding triangle before, between and after must retain its exact vertex, color and UV bytes. The other 47 collision rows, model and vehicle list, signs, road indices, ground pixels and other compressed world chunks must remain intact. The initial 173 asphalt triangles of driveway 989 must also retain their original bytes. New asphalt is bounded to the measured garage wedge. The grass mask must add 95 samples and clear three obsolete ones in the green low bit. No other public walk, mask, curb or page changes qualify.

The wall check compares all 34 surveyed points along the 12.46 m line with the new mitered corners. It verifies the 66 upward cap triangles, exposed upper edges and buried footings at both sides of every station. The 18 existing collision boxes stay fixed. The tapered heights, stone finish and 1,490 triangles of low planting are inferred. Separate replays check the exact wall and planting bytes. Pack5 passed all 27 in-memory fault tests.

House checks use the separately measured upper polygon and the recessed lower opening. The entrance depth, framing, stair heights, finishes and planting masses are reconstructions. Measurements are in metres. The lower ring must clear the actual actor radius along the surveyed path. Exterior wall probes, roof projection, fitted ridge heights and roof regions must pass at near and far distances. Roof, glass and stair position and material data must match across both meshes. Additional checks cover the exact garden suffix, split deck, both rear flights, guard rails and ground contact. The separate horizon-drape and atlas tests cover RidgeLot.bytes and the map image. Run native camera, foliage, motion and performance tests before treating any player release as accepted.
