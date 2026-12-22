# East Court at 497 East Pleasant Street

[Play on Mac](../../Amherst%20East%20Court.app) · [Walk to the middle door](../../output/east-final-east/walk.mp4) · [Compare the street](../../output/east-report/pairs/street.png), [the drive](../../output/east-report/pairs/drive.png) or [the west stair](../../output/east-report/pairs/steps.png)

Press **M**, search for **East Court**, press **Return**, choose **Go There** and press **F**. Follow the path with the building on your right. The second spur leads to a red door. **Courtyard** still brings you to the previous building. Interiors remain closed.

## Place and sources

- The [property packet](3528/packet.json) links Amherst structure 3528 to [OSM way 217241365](https://www.openstreetmap.org/way/217241365), game anchor (152.4, −461.4) and MassGIS record 116584_905344. It preserves the original instance and collider, full 26-corner ring, rotation, local roof fits and attached paths. The older MassGIS roofprint disagrees with the town outline and serves as an identifier only.
- [Amherst's 2009 basemap](https://www.arcgis.com/home/item.html?id=8ac63f8b93674729b2c7c0a3bb53ac39) and [2015 USGS elevation returns](https://usgs-lidar-public.s3.amazonaws.com/USGS_LPC_MA_ME_MA_QL1_UTM18_L1_2015_LAS_2018/ept.json) informed the stepped shell, five roof sections, six deck outlines and three private paths. [The zoning decision](https://www.amherstma.gov/ArchiveCenter/ViewFile/Item/843) informed the clay and beige siding and bronze frames. Door and window styling, stair rises, post details, screen, finish and current light fixture are estimates. The front gives the three path endpoints distinct entrances.
- The [2025 MassGIS aerial](https://www.mass.gov/info-details/massgis-data-2025-aerial-imagery) informed [14 dividers and a striped aisle](paint.json), five car placements and two shrubs. We omitted the partly obscured symbols and kept the northeast bay empty where one vehicle would overlap the historic verge. The evergreen's location and species are estimates under a measured canopy peak. See [data and credits](../../CREDITS.md).
- The [earlier estate screen](estate.md) covers 28 addressed buildings. The [new screen](../../output/east-report/estate.json) flags intersections between packed walls and historic path geometry. It cannot prove current obstructions. Building 3528 now has no flagged overlaps. Ten buildings still use generic commercial exteriors.

## What passed

- The [packed comparison](../../output/park-east-verified/check-east.json) checks the replacement against the frozen Courtyard source. One of 32,700 terrain cells changed. The old model overlapped 12.39 m² of path. Both new detail levels retain 20.62 m² beyond the western cell boundary. The 38 intermediate timber treads keep their positions and finishes at distance. The distant model simplifies trim and railings.
- The [lot check](../../output/park-east-verified/parking.json) probes the shared walk and 687.19 m² of replacement pavement. The asphalt and painted areas are clipped against the graded planes. The edge at south −432.125 m is a processing boundary. [The exit](../../output/east-final-bays-east/parking-slip.png) visibly changes texture there. The service road and traffic graph are preserved.
- The [native log](../../output/east-final-east/run.txt) records 1,661 entrance and deck probes, 781 shared walk samples, 36 rail contacts, both directions across the tile boundary and 466 camera checks. [The keyboard replay](../../output/east-final-wheels/run.txt) traveled 135.75 m including steering and braking. [North](../../output/east-final-north/run.txt) and [south](../../output/east-final-south/run.txt) drives checked 6,960 tire contacts.
- The [walk recording](../../output/east-final-east/walk.mp4) uses the built player at 1920×1080 with scripted input, camera aim and a fixed 30 Hz clock. Frame 43 is the instant vehicle exit. The car briefly hides the traveler's lower legs. [Frame changes](../../output/east-report/east-motion-east-final-east.json), [siding and glass](../../output/east-report/east-glass-east-trial1.json), [roof alignment](../../output/east-report/scan-east-final-east.json), [mist](../../output/east-final-east/mist.png), [dusk](../../output/east-final-east/evening.png) and [rain](../../output/east-final-east/rain.png) cover these views. A foreground 1080p HUD benchmark is still required for a performance claim.

## Reproduce

Start at the project root with the Courtyard, Village Park and Homeward snapshots available. The signed release should remain in place. Use a fresh key and output directory for each run.

```sh
npm run check:map
npm run check:properties
npm run check:streets
PARK_PLAYER="Amherst East Court.app" npm run check:park -- output/park-east-repeat
AMHERST_PREVIEW=east scripts/check-pavement-player.sh
AMHERST_PREVIEW=east AMHERST_EAST_FILM=1 scripts/verify-pavement-player.sh east-repeat --offscreen
scripts/next-court/film.sh east-repeat
node scripts/next-court/east-motion.mjs east-repeat-east
node scripts/next-court/scan.mjs east-repeat-east east-repeat-wing
node scripts/next-court/east-pairs.mjs output/east-repeat-pairs east-repeat-east east-repeat-wing
```

For regeneration, preserve the packed baseline first. Run `node scripts/architecture.mjs` followed by `node scripts/storefront-shells.mjs`. Both rewrite generated resources. The signed release and a clean bake matched for world, index, kit, both roof assets and storefronts. [The release wrapper](build.sh) builds a separately named candidate. Keep only one Unity build or native test running at a time.
