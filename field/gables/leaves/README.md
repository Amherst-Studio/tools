# Proposed house 4591 transfer

Run from the project root with Node 22 and Python 3.12 with NumPy and Shapely. This checks the separate trial. The Gables player still uses the signed Bend packets. These files are tools and an expected 12,928-byte BDL1 index, outside Unity. Keep the historical controls untouched.

~~~sh
d=scripts/field/gables/leaves
GIS_PYTHON="$python" bash "$d/check.sh" "$trialResources" "$privateManifest" "$correctedYard"
~~~

Supply the trial Resources directory, the corresponding BFR2 private-gables.json, and the corrected YardSurface.bytes. The third argument defaults to YardSurface.bytes in the trial directory only for an assembled trial. The original yard is rejected. Define `python` as the path to the GIS Python interpreter. Alternatively omit the environment assignment if python3 provides both libraries. To independently generate the expected BDL1 into a fresh file and check a complete candidate, use the following. A fifth argument selects Resources adjacent to a full candidate StreamingAssets, including StrollWalk, StrollStone and StrollExtras in Resources.

~~~sh
node "$d/leaves.mjs" "$trialResources" "$newIndex" --create
GIS_PYTHON="$python" bash "$d/check.sh" "$trialResources" "$privateManifest" "$correctedYard" "$newIndex" "$fullResources"
~~~

The historical control lives under .source-versions/bend-release-01/Unity/Assets. Without the fifth argument only the historical public walk can be replayed. The three scripts read the active grade and terrain samplers. A later change to the grade requires new controls.

## Expected differences

* All nine addresses survive unchanged. Only packet 8's first run changes. The old 11,464 faces at [174614,186078) become 35,371 at [174614,209985). All 278,668 other face positions, colors, UVs and tags remain byte-exact. LoopPackets has 966 runs. Every later global address advances by 23,907, with original packet ownership. BDL1 changes its input length and advances only 75 packet 8 source runs covering 2,478 faces. The verified BDL1 SHA-256 is a601f762401336c22ee4933c1ae2c568c7f3c1db4be1a49b55118563229a530d.
* The palette-based replay independently verifies 7,410 full blades, including 28 spanning packets and 18 spanning two terrain cells. Leaf counts under active masks 0, 2, 4, 6 remain 0, 7,359, 33, 7,410. All other render indices retain 021 winding and assignment after the index transfers. The BFR2 export and 1090/2454 closures have a separate guard.
* Reuse the exact Stroll assets. StrollStone rebuilds against the proposed Cherry data. SXR1 is re-encoded from the signed Bend data, with every input word and local address compared against the new mesh. Drive 1083 still begins at 163952. The five 92-face castings now begin at 213829, 228293, 242773, 257253 and 271733 globally. Their packet-local addresses survive. The historical SXR1 generator's raw global addresses apply only to the frozen input.
* Unchanged nearby contacts total 1,492 asphalt, 667 walk and 8 raised triangles. For 4591 extract all 285 top triangles before removing indices from packet 8, comprising 217 driveway, 46 walk, 2 front and 20 rear caps. The front nose sits 153.44 mm above the path. Ten rear cap levels and the final grade match 11 probes. Only deck 7741 proxies and probes change in LoopPlants. The corrected yard changes 10,293 RGB sample sites nearest to this anchor, with no alpha changes. Nearest-anchor checks do not prove legal parcel boundaries.
* This does not verify loaded pedestrian supports, walls, camera or crossing behavior. Those need the final world, contact registration, BFR2, signed-player traversal and native reviews before any switch to the new data.
