## Wildwood terrain at distance

The player draws detailed ground from a seven-by-seven group of cells. When Wildwood falls outside that group, Horizon.cs samples the DistantStreets image instead. The old image shows grass across the historic asphalt walk to the flagpole. Its color at east 102.2 m, south 255.95 m was RGB 120, 139, 73.

Use the same ground field for both views. The registered parking and walkway polygons feed wildwood-ground.mjs, the G channel of walks.bin and the WildwoodIsland branch of GroundMix.shader. GroundSurvey.cs captures that pass with the same material bindings. The crossing already receives an asphalt base in this pass. Its separate contact triangles stay in the active game. Avoid baking curb walls, parked cars, flag shadows or the live road-paint layer into the image.

### Scoped regeneration

Run from the project root. Use a signed Mac app made with the current Wildwood ground data and shader. Choose fresh folders and preserve the Grove reference image.

```sh
d=scripts/wildwood
/opt/homebrew/bin/node "$d/ground-refresh.mjs" --inspect
bash "$d/ground-survey.sh" "$APP" "$FRESH_CAPTURE"
/opt/homebrew/bin/node "$d/ground-refresh.mjs" "$FRESH_CAPTURE" "$FRESH_CANDIDATE"
```

The survey takes two pages, (0,1) and (1,1), totaling 524,288 bytes. The refresh reads the verified Grove baseline under .source-versions/grove-release-01. A third path argument overrides the image path and must match the same SHA-256. This Mac uses Homebrew Node with the project's canvas binding. Set JPEGTRAN to a different path if the installed libjpeg-turbo tools are elsewhere.

The tool records audit.json in the candidate directory. The loop survey first covered 5,013 samples. The outer edge adds 2,513 samples. The tool checks all 7,526 values against the packed field. Including the half-meter filter gives 22 aligned JPEG blocks inside the 112×96 area starting at pixel (3696,3936). All other compressed coefficients must remain identical, including 20 intervening blocks and the six previously refreshed Grove blocks. JPEG chroma interpolation can touch the first adjacent pixel. The audit measures that fringe independently. Later texture compression and mip levels can blend over a larger distance in the engine.

Review the candidate before replacing DistantStreets.jpg, retain the existing Unity metadata, then rebuild. Use ground-views.csv with -gableTour for matched near, far and return shots at the west crossing, along the cell seam and at the eastern tip. Inspect the shape, turf and asphalt together. These high, narrow camera views isolate a transition and cannot establish playability or frame rate. A future complete ground survey should follow the existing ARCHITECTURE.md recipe with a fresh AMHERST_GROUND folder. Do not update an earlier full survey with the two-page subset.
