# Harvard Avenue at North Whitney Street · evidence only

**Keep the game junction (599, 1050.2).** Independent fits through 28 historical pavement sections meet at (598.644, 1050.009), 0.404 m away. The survey does not support shifting both streets by 1–2 m. Fit the stop stripes to the incoming lanes at their observed positions along Harvard. Preserve the four corner flares and existing road connections when adjusting the pavement.

## Measurements

Coordinates are game metres east and south. The fitted Harvard axis is z = 0.138111 x + 967.3301. North Whitney is x = −0.117882 z + 722.4207. Use the individual approach fits in [registration.json](registration.json) near the shoulders.

| Approach | 2009 width | 2015 width | 2015 center offset | 2025 width | 2025 center offset |
|---|---:|---:|---:|---:|---:|
| Harvard west | 5.59 | 6.40 | +0.25 | 5.70 | −0.50 |
| Harvard east | 5.76 | 6.20 | −0.15 | 6.70 | −0.10 |
| Whitney north | 6.60 | 6.60 | +0.05 | 5.90 | +0.20 |
| Whitney south | 5.98 | 6.20 | −0.05 | 5.40 | +0.55 |

Offsets from 2009 are positive south on Harvard and east on Whitney. The town polygon is the primary geometry. The later widths approximate changes in surface reflectance or color across each approach. Canopy, shadows, sidewalk adjacency and pavement repairs limit their accuracy. The south image profile ends at z1071.02. The source widths vary enough to allow roughly 0.5–1 m uncertainty. No single correction brings every aerial edge into agreement.

## Reproduction

Run `.cache/alignment/tools/bin/python -IB scripts/field/whitney/registration.py` from the project root. Add `--report` for the measurements. The script checks the original town archive, two source tiles, EPT metadata and 18 LAZ hashes. It uses the existing Node and Python environments and reads only local files. It checks geographic evidence independently of game output.

Each section records station, lower edge, upper edge, midpoint and uncorrected span. The fits list slope, intercept and median perpendicular width. Lidar and image rows list the fitted offset, width and maximum edge spread across five thresholds. The sampled band uses ground class 2 laser intensities and image red minus blue. Each edge minimizes classification errors across 1.4–4.6 m from the fitted axis. The 2015 crop contains 169,810 non-withheld points, 79,930 classed as ground. A block record gives file name, SHA-256 in the third field, and source and retained counts in the second and fourth fields. LAZ data live under the project in `.cache/roof-scan` or directly in `.cache/whitney-survey`. Source images remain in `.cache/strong-town`.

- [Amherst town landbase 2009](https://www.arcgis.com/home/item.html?id=8ac63f8b93674729b2c7c0a3bb53ac39) © Town of Amherst, University of Massachusetts Amherst and Infotech Enterprises Ltd., [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). TOA09_ROAD feature 5 projected from EPSG 2249 and sampled before the corner returns.
- [2015 USGS point cloud](https://usgs-lidar-public.s3.amazonaws.com/USGS_LPC_MA_ME_MA_QL1_UTM18_L1_2015_LAS_2018/ept.json) and [MassGIS spring 2025 imagery](https://www.mass.gov/info-details/massgis-data-2025-aerial-imagery) from the [state tile service](https://www.arcgis.com/home/item.html?id=a3bbd504c80746ac9aedc7b5ca4e0d00).
- [Harvard Avenue](https://www.openstreetmap.org/way/9057597) and [North Whitney Street](https://www.openstreetmap.org/way/9057943) © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0. The project associates the ways with road IDs 553 and 716.
