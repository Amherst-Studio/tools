# Painted clapboards at 175 Cherry Lane

The existing house plan, wall spans and roof fits control the new finish. It covers only the outward long face of each existing horizontal board. The paint and weathering are original artistic choices. No photograph was sampled or used as a texture.

## What changes in the mesh

The bake reconstructs the three sets of outward faces from the exact 175 frame, the plan in home-plan.mjs and the course spacing in return-home.mjs. It matches each triangle by all nine Float32 position components, then resolves its triangle index in LoopPackets. An unmatched triangle stops the bake. The packet supplies the first corner of each indexed triangle for a second check during loading.

| Section | Courses on each wall | Exposed triangles |
| --- | ---: | ---: |
| Main house | 39 | 312 |
| Attached garage | 25 | 200 |
| Connector | 22 | 176 |

The 688 opaque triangles retain their original positions, face normals, winding and swatch UVs. DressSiding transfers their indices from the untextured group into one mesh with a second texture coordinate and tangents along the grain. The main packet still supplies every wall and trim surface. The texture changes no walk, planting, collider or roof geometry.

## Detail map

The linear RGBA map measures 2048 × 512 texels. The 13.81 m horizontal interval includes 100 mm of padding at both ends of the main wall. The lower twenty rows of clapboards carry the entry and shutter shadows. Other surfaces reuse twelve rows with staggered starts. Each course occupies sixteen texel rows. The shader uses red for paint relief in the original swatch color, alpha and green for the tangent normal, and blue for smoothness. The existing HDRP road-paint material supplies the opaque swatch and detail shader combination. The material instance has its own detail texture and response settings.

The raw LAP1 section takes 4,224,592 bytes, including the individual face references. Texture storage with generated mip levels is about 5.33 MiB before driver overhead. The new mesh adds one material submission when visible, with no extra rendered triangles. These are asset counts. They do not measure frame time or prove the absence of shimmer in motion.

## Repeatable checks

From the project root after the Hearth asset bake, run

```sh
node scripts/field/hearth/build.mjs --check
.cache/alignment/tools/bin/python -IB scripts/field/hearth/check-siding.py
/opt/homebrew/bin/node scripts/field/hearth/check-siding-views.mjs --baseline
/opt/homebrew/bin/node scripts/field/hearth/check-siding-views.mjs output/hearth-verified-views
```

Supply the candidate output directory for the last command. The asset check independently recovers all twelve registered wall faces, their spans, elevations, course widths and original colors. It calculates the shader's albedo detail response over successively averaged mip levels. The image check compares the lip of each board to its face at 572 projected sample lines in the door, path and eaves views. These are still daylight checks. Review the gallery close-up and moving walk as well.
