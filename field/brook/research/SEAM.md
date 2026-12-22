# Regional High School Drive at x = 288 m

From the game root run `.cache/alignment/tools/bin/python -B scripts/field/brook/research/seam.py --report`. Add folder names after the flag to inspect new captures of `brook-school-seam.png` taken with the same 1920×1080 camera. The default four controls include dry and wet views before and after the strip. The script reads only the signed Brook files and captures. Use `--binder` for individual asphalt sample values, `--image` for 90-row image statistics.

## Finding

The largest contributor is consistent with a **clamped albedo page boundary**. In `GroundMix.shader`, the 1024² detailed road bake evaluates the asphalt crack darkening in the fragment pass at the two outer texel centers, x=287.9296875 and 288.0703125. Both derive from global metric coordinates, but `Streaming.TakePage` clamps to a single tile. The two sides sample separate columns until the geometry hits x=288. Near z=973.898 (row 864 in the seam camera), the replayed crack weights are 0.987 west and 0.000 east. The low-frequency darkening factors alone are 0.680 and 1.104.

Using `PineCheck.FrontView` and the signed 3 m terrain, the predicted boundary crosses pixel x=958 at y=955. Compare the mean RGB values within 5 px either side of the registered boundary, omitting the stripe and its margins. Of 161 tested horizontal offsets (−80..80), the strongest fit to the asphalt modulation estimate occurs at exactly 0 pixels in all four controls.

| Capture | Contrast correlation | East minus west, rows 810–899 | Fitted coefficient |
| --- | ---: | ---: | ---: |
| brook-before-school | .772 | 17.85 | 56.03 |
| brook-repeat-school | .772 | 17.84 | 55.99 |
| brook-before-damp | .758 | 13.14 | 43.53 |
| brook-release-damp | .759 | 13.14 | 43.56 |

## Other effects

* Identical raw color bytes 89,86,101,2 at both sides throughout z=972..976. No nonzero condition, apron or walk samples here.
* No `paint.bin` rows own either page. The added `SchoolBand.cs` facets meet at the same x=288, z=974.4355..974.6751 and share shade 19, a 12 mm lift and world-anchored grain. The dark line persists in the controls without these facets.
* The terrain uses exactly the same boundary positions on both sides. The three-face boundary fans in `StreetGrid.cs` do create a separate normal and tangent discontinuity of about 0.2° locally. The detail texture spans 21 integer repeats per page, so its phase already matches at the tile edge.
* The wet pool has a second clamped 288² page. An estimated wet smoothness remap difference of .032 at z=973.75 could contribute. It goes to zero at z=974.25 and the visible line remains in dry captures.

## Suggested isolation

First match both edge texels' procedural asphalt inputs to the shared metric boundary. Preserve road paint, physical grade, the filtered terrain UVs and all footprint sampling. Check the 1024 and 512 albedo sizes and the 288 gloss bake separately. Repeat the same four views and compare the fitted coefficient and dry/damp contrast against off-line residuals. A reduction below the old 95th percentile away from the seam (about 14) would distinguish a fixed page break from ordinary local texture.

These results are a CPU replay plus native image evidence. The shader hash, floating-point fusion, material filtering, shadows and tonemapping can differ on Metal. Only a native A/B isolating shader inputs can assign exact contributions.
