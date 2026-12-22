# Village Park 3515 exterior study

Amherst Grove replaces the older storefront here. [Evidence and measurement limits](SOURCES.md) distinguish this footprint from examples elsewhere in Village Park.

The [survey packet](packet.json) registers the 24 wall corners, longitudinal roof stations, three private path centerlines and six deck outlines. The game uses metres east and south of the common origin. Column positions below use local coordinates relative to the anchor `[141.8, 12.897, −406.5]` at yaw 0.159379128 radians. A station is the path or deck contact projected onto its corresponding wall.

| Survey feature | Wall edge | Local u | Local v | Interpretation |
|---|---|---:|---:|---|
| SWALK_CL 3321 | 3 to 4 | 2.43526 | −9.85379 | North entry |
| SWALK_CL 3322 | 7 to 8 | 2.43518 | 1.13326 | Middle entry |
| SWALK_CL 3255 | 13 to 14 | 6.19127 | 10.75685 | South entry |
| STRUCTURES 3835 | 23 to 0 | −6.49998 | −12.39262 | 1.88 m slider |
| STRUCTURES 3833 | 21 to 22 | −6.86251 | −5.98789 | 1.72 m slider |
| STRUCTURES 3831 | 21 to 22 | −6.86257 | −2.66707 | 1.72 m slider |
| STRUCTURES 3828 | 21 to 22 | −6.86259 | 3.71682 | 1.72 m slider |
| STRUCTURES 3824 | 19 to 20 | −3.14266 | 6.92263 | 1.72 m slider |
| STRUCTURES 3820 | 17 to 18 | −2.71095 | 13.42485 | 1.88 m slider |

## Design assumptions

- The 2007 Amherst Village Park approval supports clay horizontal siding, lighter projections and bronze windows with coordinated trim. The colours are approximations. The model carries the lighter finish through 16 courses on the three projecting lower walls. Current materials and the extent of earlier renovations are uncertain.
- The lowest landings and deck surfaces are 0.420 m above the anchor. The thresholds are at 0.440 m and the inferred second floor at 3.050 m. All opening sizes, sill heights, door panels, colours, shades, rain hoods, lamps, 11 drain locations and gutter profiles are design choices. Two high windows on the north and south end walls fit below the measured roof slopes. Their existence has not been confirmed. Pad 2363 has no additional door.
- Six transverse strips and a seventh short west-facing return close the upper wall steps. The D roof starts at local v = 10.14 m inside the C roof, following [the elevation returns](transition.json). The original perimeter step at v = 10.37954 m stays in place. This change lowers the error against the fitting samples. The joint remains inferred. The overlapping gables use the roof module’s inferred valley across a 22 cm overlap. The small reversals near the two other ridges are carried by the closed roof rim.
- The square-edged entrance hoods follow the proportions seen elsewhere at Village Park. Their modeled depth of 87 cm is an estimate. The exterior windows use the existing residential shader with 58 distinct pane keys after the adjacent 3528 schedule. At distance the panes retain their positions, curtains and illumination. Wall panels and trim are simplified.

Run `node scripts/exit-court/3515/check-facade.mjs` from the project root to verify the assembled near and distant meshes. The contact offsets reported by this check describe registration within the model. The source surveys do not establish submillimetre accuracy in the real world.
