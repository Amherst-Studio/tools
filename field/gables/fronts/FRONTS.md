# North bend paving study

This offline trial targets building 4591, garage drive 1090 and path 2454. It leaves the released player, current Unity assets and original Bend records untouched.

From the project root, give `check-fronts.sh` three arguments, in order.

1. The isolated `Unity/Assets/Resources` directory containing the trial Cherry, LoopPackets and East binaries.
2. The trial `BendLeaves.bytes` matching that Cherry pack.
3. A fresh workspace directory under `.cache`. It receives four small C# files copied from the Bend snapshot and the generated `BendFronts.bytes`.

Use Node 22 and the existing Python environment with NumPy and Shapely. The replay expects the signed Bend sources in `.source-versions/bend-release-01`. The runner applies `hooks.patch` only to the four scratch files. It performs a static source and geometry audit. Player startup, terrain streaming on Metal and physical entry still need native verification with a future build.

## Registration

`survey.mjs` extracts ranges from actual packed materials. It compares every unchanged parcel against the signed Bend inputs and replays 4591 from the measured lot using the retained driveway guide. The resulting `private-gables.json` records geometry and packet provenance. It does not associate any native Bend captures with the new lot. Its values apply to the 314,039-face trial only.

The proposed BFR2 asset has 14 half-cell and material rows, each with the active surface and nine distant drapes. Four vertical closures follow the rows, in path west, path east, driveway west and driveway east order. Their UVs start where the existing top surfaces end. Both closures are inactive whenever terrain ownership agrees on the two sides. The earlier drive 1083 retains its own dedicated closures in StrollExtras.

The six other private walk entrances keep their historical overlap and setback constraints. The new path shares a continuous 2.244638 m boundary with the asphalt and has no positive-area overlap. It finishes at the wall-referenced 0.720 m step. The checker verifies the common line, entrance setback and ground contact at all ten grid resolutions. The trial reader and generator are paired. Applying the patch to BFR1 alone will be rejected.
