# Cherry Lane 4591 world cell

Run at the repo root with Node 22.23.3, using the project’s zlib build `1.3.1-e00f703`. With the 4591 registry applied in `scripts/loop-sites.mjs`, run the script directly. For a staged rehearsal append `--registry .cache/gables-pack/scripts/loop-sites.mjs` to any command. The file is loaded at the original module location to resolve its relative imports.

```sh
node scripts/field/gables/cell/cell.mjs
node scripts/field/gables/cell/cell.mjs --emit "$EMPTY_PACKET_DIRECTORY"
node scripts/field/gables/cell/cell.mjs --assemble "$EMPTY_WORLD_DIRECTORY"
node scripts/field/gables/cell/cell.mjs --verify Unity/Assets/StreamingAssets/Amherst
```

Default mode recalculates all fingerprints without writing. Emit mode saves the 16,818-byte zlib stream, full index and manifest. Assemble mode reproduces the entire enhanced world pair from the frozen Bend release, writes to fresh file names in the specified directory, then reads both files back. Both output directories must already exist. The caller owns placement of the verified pair. Verify mode works on any directory containing the final two files, including a player’s Amherst streaming directory.

The native source remains intact. It has one placeholder at (723.7, −1126.1). As in `scripts/architecture.mjs`, apply `transformHomes` and `flatMap(loopBoxes)` before serializing UTF-8 JSON with its little-endian byte length and compressing the tile with zlib level 3. The original registry reproduces the Bend metadata. The revised one replaces only the two earlier footprint rows in 5,−8 with a concave wall, two rails and the light. Retain the original instances, road IDs, signs, 331,776 terrain bytes and 495 triangles. Both 4,−8 and 5,−8 retain the exact half-metre garden test over 165,888 samples. These tests do not verify separate sidewalk masks.

The revised directory entry is [35296168, 16818, 368960]. Offsets of all 32,418 following entries increase by 752. Every other compressed payload stays intact. The player skips the two-byte zlib wrapper and computes remaining geometry bytes from the raw length, metadata length and terrain size. Both raw-deflate and wrapped decoding yield the same bytes here.

| Output | Bytes | SHA-256 |
| --- | ---: | --- |
| world.bin | 280585635 | 5feaea5dd85ae2a93b871aff20911721bbcf250d80eea63c1a5cccccdf881878 |
| index.bin | 1073771 | 20c928fb08049871625e82fd9693fdb5a7eab55ca1d47fd653fc3027cc8094d7 |
| 5,−8 compressed | 16818 | 43e4d2245b332555f7507d660a392bbd4a8f71ad55e3a2658269393b8c14eb63 |
