# Under the Cherry Lane walk

The survey renderer in [verges.mjs](../../verges.mjs) stamped the warm concrete swatch over bituminous paths tagged −28. At 1.125 metres per texel, even a thin line of that colour can show through the lawn beside a separately drawn walk. [The Porchlight study](../porch/STREET.md) documents where this happened and which model owned the path.

The correction uses the original terrain under the paint. [stroll-lawn.rgb.z](stroll-lawn.rgb.z) stores just the unpainted 208 × 96 RGB crop from pages 780–782 of the original 4,927-page native survey. The script checks their individual hashes when the native cache is available. It averages each two-by-two group in squared RGB, reverses the rows to the atlas convention and reproduces the original overlay with eight subrows per texel. All 468 quantized JPEG blocks must match the signed Porchlight crop before the script makes any prospective change.

The old overlay is omitted on exactly the [walk.mjs](walk.mjs) selection. The three signed inputs comprise 690 faces of SWALK 2458 in cell (3, −8), 3,130 faces in (4, −8) and 233 in (5, −8). Another 146 nearby faces keep their original overlay. No global material rule changes. No new runtime texture or extra draw call is needed for the colour correction. The separately drawn walk geometry is necessary for the path to remain visible on this ground.

## Scope and checks

The code changes 847 input texels. The JPEG crop occupies x 4096–4303 and y 5104–5199, inclusive, measured from the top left. It changes 64 luminance blocks and 29 blocks in each chroma plane. A coefficient comparison checks the rest of this crop and a masked comparison checks the entire exterior. Among the 254 texels with at least 80% coverage, the median underlying RGB changes from (170, 168, 134) to (111, 120, 70).

JPEG compression affects some adjacent decoded pixels. The largest absolute channel difference outside the footprint is 12 out of 255. Eleven samples exceed 9. The neighboring retained path changes by at most 3. Samples at least 0.8 m inside the 1077 and 1078 driveway rings change by at most 5 and 6 respectively. These are source texture checks. The Metal player uses a compressed mipmapped texture and separate meshes.

## Reproduction

Use the project GIS Python with NumPy and Shapely, plus the installed libjpeg-turbo tools. Run from the repository root. The first command needs the original native survey cache. Omit its final two arguments to check only the compact source and frozen player inputs. Pick a fresh directory for the second command.

~~~sh
p=.cache/alignment/tools/bin/python
a=scripts/field/stroll/stroll_atlas.py
"$p" -IB "$a" --control --native .cache/verges/survey
"$p" -IB "$a" --build .cache/stroll-atlas-review
"$p" -IB "$a" --verify Unity/Assets/Resources/DistantStreets.jpg
~~~

The script never overwrites an existing atlas. For a controlled rollback, the original is [the frozen Porchlight JPEG](../../../.source-versions/porchlight-release-01/Unity/Assets/Resources/DistantStreets.jpg). Pair it with the earlier walk renderer during comparison. The 4,053 faces of the original live walk, their collision and the survey geometry remain unchanged.
