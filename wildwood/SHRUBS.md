# Wildwood west planting

Three low crowns correspond to the three observations in `scripts/wildwood/walk-west.json`. The [2011 MassDOT school plan, sheet 6](https://www.amherstma.gov/DocumentCenter/View/4985#page=6) marks the retained shrub west of the bike pad. The fitted plan position, already adjusted in `pad.json`, lies about five centimetres from the centroid of 17 low laser returns. Two more low clusters flank the walk by the classroom. The [November 2024 bicycle event photograph](https://theamherstcurrent.org/2024/11/01/amherst-elementary-students-pedaled-to-school-to-celebrate-walk-bike-roll-day/) and [MassGIS 2025 orthophotography](https://www.mass.gov/info-details/massgis-data-2025-aerial-imagery) supply context. No image is reused.

The 2015 USGS QL1 cloud, set `USGS_LPC_MA_ME_MA_QL1_UTM18_L1_2015_LAS_2018`, supplies the samples 0.5–1.4 m above the fitted ground. The layer provenance, source hashes and limits are in `receipt.json`, `walk-west.json` and `SOURCES.md`. The survey registration can differ locally by about 0.5–1 m. The footprint shapes, individual stems, species, mixed autumn palette and present state are inferred. Local U,V are in metres with the Wildwood registration applied once.

| Site | U | V | Returns | Median height (m) | Modeled apex (m) |
|---|---:|---:|---:|---:|---:|
| Pad west | −88.53491 | −4.44305 | 17 | 0.93627 | 0.936 |
| Classroom west | −70.62649 | −3.56992 | 22 | 0.93470 | 0.935 |
| Classroom east | −66.04571 | −4.37325 | 20 | 1.05855 | 1.059 |

The artist-fitted footprint uses three overlapping sprays per crown. All nine transforms reference the existing native Understory branches and Canopy material. No new atlas or shader is needed. Near-range geometry totals 261 bent shoots and 1,044 triangles. Each root intersects the local terrain independently and uses the existing authored planting flag because the coarse walk-exclusion bit would suppress the western plant. No walk, tire or collision surface is replaced. The full card hulls, including transparent corners, are checked against the survey, modeled walk, rack pad, reserved table bounds and tree buffers. Run `node scripts/wildwood/check-shrubs.mjs --packed` from the project root for the packed transforms.
