## Wildwood flagpole and walkway

The Town of Amherst's 2009 INFRA point 7785 lies on asphalt walk 7386. Aligning the town data to the spring 2025 aerial moves the pole and its collision box 3.54 m to local (−43.29599, −31.37567) m or game east 102.49195 m, south 256.21034 m.

The [parking measurements](measurements.json) put the new pole 7.9 cm from the bright spot at its base. The center of the brightest tenth of pixels within 75 cm gives a second estimate of 9.7 cm. Both estimates use the same aerial image. Differences between the survey and image dates limit the precision. See the [feature packet](../../src/wildwood-parking.json) for sources and terms.

Six elevated [USGS 2015 laser returns](https://usgs-lidar-public.s3.amazonaws.com/USGS_LPC_MA_ME_MA_QL1_UTM18_L1_2015_LAS_2018/ept.json) cluster near the unshifted town point. The tallest is 9.08 m above a local fit to 134 nearby ground returns. We interpret this as a nominal 30 ft (9.144 m) shaft, with a finial and a stationary cloth flag. The scan does not establish the height of the tip, flag size, colors, hardware or present-day condition. No continuous rail is supported by this survey or the aerial view. The two curbs sit on the planting side of the path.

The center of the base is 104 mm above terrain on the raised asphalt walk. The 44 cm square collision outline leaves about 1.40 m on one side and 1.28 m on the other. The player can walk through either gap with room to move sideways by 91 cm or 80 cm after allowing for the game's 24 cm pedestrian radius. These estimates apply only to the model.

Run `node scripts/check-wildwood-flag.mjs --source-only` from the project root to check the mesh, collision box and 802 points along both passages. After rebuilding the map and school assets, run the same command without `--source-only` to inspect the collision box in `world.bin` and mesh in `Places.bytes`. Check the walkway triangles in the map with `node scripts/check-wildwood-island.mjs`.
