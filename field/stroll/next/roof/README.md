# Proposed roof and wall joins for Cherry Lane structure 4591

This is a geometry study for record `117164_906002` on the northeast bend adjacent to 175. The town identifier is a structure ID. No house number has been assigned. [The original study](../README.md) contains the source map, approach camera, driveway and collision comparisons. The frozen Eastbank release is unchanged.

## Reproduce

Run from the project root with the project's Node 22 on PATH. The bundled ChatGPT Node executable cannot load the native canvas binding used by the original imagery check. Both Python commands are read-only. The second emits the complete candidate JSON to stdout.

```sh
export PATH="$HOME/.nvm/versions/node/v22.23.3/bin:$PATH"
roof=scripts/field/stroll/next/roof
.cache/alignment/tools/bin/python -IB "$roof/check.py"
.cache/alignment/tools/bin/python -IB "$roof/build.py"
```

Keep the study tree together if relocating it. The scripts resolve the adjacent [plan](../plan.json) and [study verifier](../verify.py) by script location. They expect the local survey caches, Node, the project survey grid and frozen Eastbank sources and assets at repository-relative paths. The verifier regenerates the candidate and checks all values against [candidate.json](candidate.json). It checks the original survey and packed baseline before validating roof and wall topology at world Float32 precision.

## Assembly

Retain origin (723.7, −1126.1), datum −20.45 and yaw 0.6720622518475006 rad, corrected +5.831° from the old model. Local +v faces the road. For c = cos(yaw) and s = sin(yaw), map (u,h,v) to (723.7 + c·u − s·v, −20.45 + h, −1126.1 + s·u + c·v). Units are metres.

* Use all 22 `outline` vertices as the measured concave footprint, including jogs at the entrance, stack and rear extension. Preserve rear stair 7741 and model 49. Use the exact garage edge 14→15 at 0.6720480769639332 rad for joinery. Preserve neighbors and the other individually angled garage.
* `plane[id]` is [a,b,c] with h = a·u + b·v + c. Use the indexed [u,h,v] positions and zero-based triangles in `sections` for the outward roof. Fourteen pitches plus the top of the stack give 65 disjoint triangles. Include the six `tucks` patches (18 additional triangles) below higher overhangs to reach the actual walls. Keep them out of collision.
* The 62 `edges` identify six ridges, six valleys, nine eaves, 17 rakes, 15 overlap edges, five stack joints, three exposed stack edges and one coplanar seam. Start and end follow the owning patch clockwise in UV. Each overlap or stack joint records the lower endpoints separately. Leave the coplanar seam continuous. Use the actual lower wall positions for soffits and flashing. Extruding a wall at every upper overhang would put it beyond the supports.
* Use `walls[i].spans` along each measured edge, 32 spans total. A span gives two UV positions and corresponding upper heights on the roof surface. Allow for the thickness of the eave trim. The shell's null lower heights indicate a foundation to fit to existing grade. Face outward with start-low, start-high, end-high, end-low. The verifier's −4 m sentinel is purely for interval checks.
* The 11 `joins` contain 16 raised wall spans with both high and low roof intersections. Use those for the returns above lower roofs. Keep these out of the ground footprint. The garage party line runs from corners 14 to 17. The smaller gable ends over wall 12→13 at v ≈ 6.372. The taller front gable projects to v = 5.535 above its inferred supporting wall at v = 5.295. The cheek joins to the right canopy at u ≈ 3.028. The rear return follows u ≈ 6.165. These hidden joins and overhang lengths are modeled estimates.

| Ridge | Constant axis | Exposed interval on other axis | Height |
| --- | ---: | ---: | ---: |
| Main | v −0.8465 | −1.3444 to 11.7150 | 10.6597 |
| Garage | v −1.3062 | −9.1990 to −1.3444 | 8.3775 |
| Garage front | u −5.1083 | −0.7123 to 3.9500 | 7.8487 |
| Main front | u 2.5600 | −0.0216 to 5.5350 | 10.0019 |
| Smaller front step | u 1.2736 | 5.5350 to 6.6100 | 8.7388 |
| Rear | u 4.2975 | −7.6400 to −3.6456 | 8.4878 |

The ridge axes and peaks follow intersecting planes. Exposed lengths depend on the estimated eave limits. Sixteen laser observations on the smaller front step continue the left slope of the higher gable with 37 mm median absolute residual. The opposing slope fits 13 points with 53 mm median residual. See `newEvidence` (u,v,h). Keep the three old procedural dormers off the fitted roof. Each old peak exceeds the highest nearby laser observation by at least 0.947 m. The right side's projection has 15 returns above +10.8 m with median +11.32 m. This supports a stack there. The inner extent at u = 10.845, finish and flue details are uncertain. The dark field in spring 2025 imagery cannot establish a solar array.

## Frontage study

* PWALK 2454 and SWALK_CL 6409 lead to u 4.57220, v 6.73376 on the low front wall. The roof at the axis is +3.84964 m before trim. A 1.39 × 0.72 m trial landing lies within the mapped walk. A proposed top at +0.88 m gives 153 mm rise from the toe on frozen game grade with 36 mm paving. The landing, door style and rise require an actual gameplay check.
* Center the inherited 4.93 m wide door over DRIVEWAY 1090 at (−4.80341,3.73946), 2.296 m from the previous opening center. This placement and width are design choices. The 7.422 m driveway edge is measured. `front.garage.sampledDriveEdge` uses **[u,v,h]** with 26 mm paving included. Grade rises from +0.3954 to +0.5765 m across the proposed opening. A fitted sill or apron is needed to avoid a gap at the door. Preserve the road tie and ground outside this property.
* INFRA 4700 marks a light at (5.32375,11.45037). Two returns at +2.21 and +2.29 m are above one +0.78 m ground return. Existing game grade here is +0.584 m. Check other object layers for a post before adding one. Its appearance is uncertain.

## Fit and limitations

For 1,330 class 1 last returns above +2.5 m inside the structure, compare the highest surface at each location. The old mesh filter includes triangles whose vertices are all above +2.3 m. Results here compare fitted geometry against the same survey used to derive it. [The prior study](../README.md) reports separate fivefold errors for isolated facets.

| Sample | Eastbank median / p90 | Candidate median / p90 | Residuals above 0.25 m |
| --- | ---: | ---: | ---: |
| 1,245 common hits | 0.366 / 2.386 | 0.065 / 0.187 | 758 → 95 |
| 182 common garage front | 1.594 / 3.567 | 0.069 / 0.164 | 133 → 6 |
| 428 common main front | 0.909 / 2.376 | 0.069 / 1.544 | 301 → 49 |
| 33 common front step | 1.895 / 2.497 | 0.050 / 2.827 | 32 → 7 |

Eastbank misses 85 sampled positions. The candidate covers all 1,330 with 0.067 m median, 0.341 m p90 and 138 over 0.25 m. **The front step's 90th percentile worsens.** Seven large residuals remain there, including returns below the projection. Preserve that uncertainty when detailing the eaves. Check the elevations again after packing. Test the drive, walk, rail clearance, both street approaches and the near/far transition in the game.

At Float32 precision the 276.738 m² roof projection has no overlapping top faces and leaves under 0.000004 m² of the 259.182 m² town footprint uncovered. All 44 vertical support nodes balance. Numerical closure measures geometry consistency only. No finished mesh, gameplay, visual or performance tests were run.

### Sources

[Amherst 2009 landbase](https://www.arcgis.com/home/item.html?id=8ac63f8b93674729b2c7c0a3bb53ac39), © Town of Amherst, University of Massachusetts Amherst and Infotech Enterprises Ltd., [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), clipped and projected using scripts/amherst_2009.py. [USGS 3DEP](https://www.usgs.gov/3d-elevation-program/) 2015 laser returns in the local orchard extract. [MassGIS spring 2025 orthophotography](https://www.mass.gov/info-details/massgis-data-2025-aerial-imagery) for contextual brightness in the prior study only. No photography included.
