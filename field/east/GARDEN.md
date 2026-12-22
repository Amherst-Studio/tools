# Garden at town building 4571

The local frame belongs to parcel record 117144_905893. Positive v faces the street. The relevant [2009 town survey](https://www.arcgis.com/home/item.html?id=8ac63f8b93674729b2c7c0a3bb53ac39) (© Town of Amherst, University of Massachusetts Amherst and Infotech Enterprises Ltd., [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)) identifies structure 4571, drive 1078, private walk 2427 and retaining wall 1294. All measurements below are in metres. No street number is inferred.

## Two small foundation plantings

The [2015 USGS 3DEP point cloud](https://usgs-lidar-public.s3.amazonaws.com/USGS_LPC_MA_ME_MA_QL1_UTM18_L1_2015_LAS_2018/ept.json) has two small clusters between the front wall and the existing beds. Each height is above a least-squares plane through the nearest 36 classified ground returns, fitted at the individual sample. These are last returns in class 1 (unclassified). Their positions and heights support a low feature, but a return does not identify a plant.

| Local centre (u,v) | Game centre (x,z) | Heights within 0.55 m | Model top over local grade | Closest house or paving |
|---|---|---|---|---|
| −10.11, 4.68 | 714.54418, −1022.96384 | 0.336, 0.753, 0.759 | 0.744 | 0.641 |
| 1.48, 4.317 | 703.19312, −1020.59457 | 0.807, 0.831, 0.897 | 0.845 | 0.202 |

The [spring 2025 state orthophoto](https://www.mass.gov/info-details/massgis-data-2025-aerial-imagery) puts the two points in deep roof shadow. At level 19, row 193839 the first is pixel (2.97, 211.95) in column 156549 and the second (207.58, 222.72) in 156548. Neither exact stems nor the continued presence of particular species is verifiable. The two compact deciduous forms, muted autumn colours, widths and branch placements are artistic inferences. Other isolated returns near the walls have no added plant. No foliage was inferred from the tall rectangular return pattern on the drive.

## Inherited garden and corrections

The Ridgewalk release preserves the prior site frame in the source packet. Replay uses that frame for seed stations, historic detached beds, wall, mailbox, lawn mowing direction and guide. The corrected shell and walk set the foundation shadow and paving. A separate seed isolates the two additions. They add 2,304 triangles to the first property's existing detailed mesh, with no added renderer, texture or collision object.

* The first five border groups preserve all 1,956 positions and colours. Three groups would overlap the walk or drive by 0.0055, 0.2058 and 0.3405 m². Moving each as a unit by (0, 0.17), (0, 0.59) and (−0.57, 1.55) in the corrected frame leaves 0.097, 0.222 and 0.431 m clear after reshaping their leaves.
* Only these three groups get the detailed leaf treatment. Each of 157 leaves keeps its original root and tip, inherits both old leaf hues and curves around a raised midrib. The 189 hydrangea florets use the original spiral, their source palette, tapered filaments and four folded lobes. The nine main flower stalks and all edging stones keep the prior mesh at the adjusted positions. This replaces 1,392 faces with 7,404 (+6,012) without adding a separate renderer or material. Leaf and petal details are an interpretation.
* Of 144 instanced shrubs, only zero-based row 3 moved. At the 0.42 Canopy material cutoff, the source alpha texel centres projected up to 0.157 m across walk 2427. A shift of +0.46 along v with updated grounding leaves even the card hull 0.103 m clear. The neighbouring row 2 has transparent corners inside the polygon, but its opaque samples clear by 0.0067 m. The check uses the full-resolution source atlas. Runtime mip filtering may soften the edges.
* The new apron covers 31 four-blade clumps at the old garage shoulder. They follow the western verge. Six others with protruding tips moved outward slightly. All other clumps keep their earlier positions. The nearest tip clears the new asphalt by 0.007 m. The independent detached flower beds and wall 1294 keep their previous packed triangles.

## Reproduce

Run from the repository root with the GIS environment. The first command reads the signed Ridgewalk baseline and a candidate project root. Omit the argument to test live assets. The second command needs the cached USGS survey and state tiles.

```sh
.cache/alignment/tools/bin/python -IB scripts/field/east/check-garden.py .cache/east-run/pack2
.cache/alignment/tools/bin/python -IB scripts/field/east/measure-garden.py
```
