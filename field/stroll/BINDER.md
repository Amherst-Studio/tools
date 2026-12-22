# Cherry Lane south return, road surface

Run `.cache/alignment/tools/bin/python -IB scripts/field/stroll/binder.py` from the repository root with Node available. Optional argument `output/<capture-prefix>-throat` reads equivalent captures paired with `output/<capture-prefix>-paving`. The script reads the actual 4,−8 class mask, PCI2, RoadRules and unscaled native 1920 × 1080 PNGs. Captures are existing Stroll diagnostics, no player launch here.

## Streetside test at the road bend

[Active tile](../../../output/stroll-fix-binder/binder-throat-live.png) · [Distant terrain](../../../output/stroll-fix-binder/binder-throat-ridge.png) · [Active again](../../../output/stroll-fix-binder/binder-throat-back.png)

The [new measurement](binder_switch.py) uses the signed Streetside player. Moving across the actual terrain boundary changes the median local contrast at 1,935 interior road samples from 5 to 1, then back to 4 on return. The median height shift of 0.533 m projects to 8.12 pixels. Even after correcting for projection, 17.67% of the samples change by more than 15 RGB levels and only 0.88% change on return.

At the curved edge, a contiguous group of samples covering about 31.5 m² shifts from asphalt to green and back again. Of this, 25.5 m² is at least a metre inside the mapped roadway. Preserve the surveyed ROAD 5 return in the distant surface. Check the separate 1094 driveway after repairing this surface. The driver camera at this distance looks through woodland and cannot establish road visibility. These are deliberate magnified inspections.

Run `.cache/alignment/tools/bin/python -IB scripts/field/stroll/binder_switch.py` for the terrain crossing. Run the first command above with `output/stroll-fix-throat` for the Streetside replay of the earlier 795 m inspection.

## Separate results

The throat cameras are both in 4,−13 looking at 4,−8. The 795 m cut in Neighborhood.Stream controls the Cherry object, including drive 1094. Both views use the same 6 × 12 m distant terrain grid. It is lowered by .54 m at nodes. The apparent gap from the actual 3 m graded surface varies from .318 to .707 m at road texel centers here. Reusing live heights on the ridge would float.

The audit uses 0.5 m road texel centers with same-class neighbors within a 1 m disk. A change means any channel moved >15 on a 0–255 scale. The 795 m pair uses fixed screen samples, projecting the points on the ridge in the first frame. Region x612..684, z−1116..−1068 m, cropped to the screen. No occlusion claims. The driveway uses the interior of the recorded 1094 ring inset .25 m.

| Stroll throat | Samples | In median RGB | Out median RGB | Changed | Return changed |
|---|---:|---|---|---:|---:|
| Road interior | 1,985 | 84 84 87 | 85 84 87 | 0.6% | 0.3% |
| Road edge | 590 | 89 90 85 | 89 91 86 | 2.2% | 0.68% |
| Locations of near PCI repairs | 101 | 83 83 88 | 83 83 88 | 0% | 0% |
| Drive 1094 | 204 | 75 78 85 | 145 136 131 | 100% | 0% |

At the real terrain switch elsewhere in the same owner tile, lane-paving north/east, the script reprojects each point to its actual surface for each camera. Local contrast is the median of absolute maximum channel differences over 14 cm east and south offsets.

| Stroll paving | Core locations | Near median RGB | Far median RGB | Near → far contrast | Changed | Return changed |
|---|---:|---|---|---|---:|---:|
| North | 250 | 91 89 96 | 86 85 89 | 5 → 1 | 14.4% | 1.2% |
| East | 592 | 103 102 109 | 92 91 98.5 | 4 → 1 | 31.4% | 0.51% |

The near binder actually appears lighter on average in these controls. Keep driveway retention separate from the texture issue. Contrast is a diagnostic for fine detail and includes compression, lighting, foliage and motion. Visibility at a normal viewing angle is unresolved. The proposed binder.csv is for a future camera owner to exercise the 4,−8 boundary at the throat, both directions plus ordinary FOV. No captures using that file have been made here.

## Inputs and constraints

* 4,−8 spans x576..720 and z−1152..−1008 m. The signed world mask has 2,072 m² of road-class texels, 723.5 m² inside the diagnostic region. scripts/cherry-throat.mjs includes the curved 2009 ROAD 5 return and .10 m under-gutter allowance. Use the final road field, shoulder and frontage data, without recoloring an entire road buffer.
* Neighborhood.cs and GroundMix.shader bake the actual worn_asphalt_Diffuse texture, condition field, lane wear, noise, cracks, apron, verge and edge into a 512² sRGB page or 1024² within 185 m. Weatherbed consumes this and a separate 288² linear mask. SetWet varies smoothness, tint and detail. Streaming.Retire recycles both pages. Reusing their references can substitute another cell's surface. A first approach from far away has no live tile to copy.
* Pavement.cs reads 212 RoadRepairs triangles at +5.5 mm. Of these 73 intersect the throat window, occupying 27.74 m² in union. Near markings are +12 mm and ApproachPaint.cs uses +43 mm in its supported ring. RoadRules contains zero paint triangles intersecting 4,−8 even after checking all eight neighbors. Curbs, gutter, inlets, leaf litter, cracks, 1094, walks and raised caps have independent ownership. Keep all live positions and controls. A flat driveway fronts[8] is a different material.
* scripts/houseline-streets.mjs lays [72,73,81] with width coverage, followed by survey details and JPEG encoding. The native distant slope uses TownSurface, DistantStreets at 1.125 m per texel, .08 dry and .26 wet smoothness. The 144 m owner occupies a 128² square. JPEG top-origin rectangle [4160,4288) × [5088,5216), Unity bottom-origin [4160,4288) × [2976,3104).

## Recommended experiment after 1094

1. Have the sole native runner record one real dry page after GroundMix pass 0, plus mask pass 1. Compare north/east and proposed throat cameras. Try a single offline sRGB 512² or 1024² patch blended in linear light into the same valley base outside the measured paved support. Keep the nonroad texels, private drives and exterior borders on the signed valley source. Fade the delta to zero at cell borders and coarse mips. Keep the existing distant slope tint, smoothness and anisotropy initially. If testing a weather mask, include dry and wet comparisons because SetWet differs from slope.
2. Prefer resampling only existing ridge triangles through a second material. Cell bounds fall on all relevant 6, 12, 36 and 72 m intervals. Keep vertices, normals, elevations and triangle coverage unchanged. The horizon worker already computes normals over the original order, so split indices after accumulation. A second material can use the same ValleyUV with scale (64,64), offset (−32.5,−23.25). Publish with the same completed mesh as PublishRidgeLot. Use active.ContainsKey(4,−8) to keep the near page authoritative and the prior slope as a fallback. Never key this on the Cherry 795 m toggle. Outside FarCells revert to the atlas.
3. A contiguous extra submesh can reuse a small prefix of the index buffer. Keep static order for CPU normals. Swap only target triangles and an equal-length prefix in a bounded GPU index staging buffer, restoring old target rows when the published grid changes. Assert the exact triangle multiset and no overlap. A whole index-buffer rebuild costs 4,978,656 extra bytes per publication. Avoid per-frame allocations. No second skin or height bias is required. If testing projected distant PCI separately, clip each face on x648 and z−1080 then the actual grid lines and diagonals, transfer original UV and local/144 coordinates and use the same +5.5 mm offset. Check z stability at oblique angles. Keep raised paint and wet controls independent.
4. One additional material implies an additional submesh submission per relevant render pass. Estimate ~171 or ~683 KiB for one BC1 mip chain, excluding optional mask, initialization and material overhead. A 512² ARGB32 mip chain takes ~1.33 MiB. A permanent repeat for every far tile would be expensive. Test just 4,−8, with a cold far spawn, north/east edge, rapid reversals, 6/12/36 grid transitions, rain and a 1080p manual-drive profile. Reject if the change is invisible at regular FOV or introduces stalls, shimmer, wet seams or duplicate surfaces. No performance gain or native result is established by these calculations.
