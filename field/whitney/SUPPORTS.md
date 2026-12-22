# North Whitney Street and Harvard Avenue

## Evidence and interpretation

The [2009 town survey](https://www.arcgis.com/home/item.html?id=8ac63f8b93674729b2c7c0a3bb53ac39) records poles 10267, 10265, 10266 and 10263. The middle and eastern poles are marked POLE-LT. © Town of Amherst, University of Massachusetts Amherst and Infotech Enterprises Ltd., [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The fifth record, 10279, identifies the existing west-side lamp. The new cable reaches its existing mount. The four added supports and their collision footprints belong to cell 4,7.

The [2015 USGS laser survey](https://usgs-lidar-public.s3.amazonaws.com/USGS_LPC_MA_ME_MA_QL1_UTM18_L1_2015_LAS_2018/ept.json) contributes upper clusters 10.29–10.42 m above ground, bands of returns along the four spans, and seven points near a possible west-facing light head on 10265. Attachment heights and sag are estimated by fitting vertical offsets from the line between local ground medians. Samples cover only part of each run. The northern upper lines use the shape of the adjacent southern fit. The west line meets the existing lamp mount at 6.572 m. Crossarms, timber, exact conductor count, fixture designs and the second light's orientation are estimates. The heads use ordinary vertex colours for daytime scenery. They add no dynamic lights.

The original inferred street-blade mount falls 2.41 m inside ROAD 5. The replacement at (592.48,1042.82) lies on the northwest verge, 0.72 m from the mapped road and 0.54 m from the walk. Twenty-five elevated samples at that corner come from a single 2015 flight line under a canopy. They do not establish the presence of a blade. Treat the position and text as estimates. [2025 aerial imagery](https://www.mass.gov/info-details/massgis-data-2025-aerial-imagery) provides visual context only. The 2009 hedge 5209 is omitted because the later surveys do not corroborate a continuous hedge.

## Checks

Run from the project root. The [registration](REGISTER.md) describes the shared local sources.
    
```sh
d=scripts/field/whitney
.cache/roof-scan/venv/bin/python -IB "$d/support-evidence.py" | cmp - "$d/support-evidence.json"
node "$d/check-supports.mjs" --packed
.cache/alignment/tools/bin/python -IB "$d/check-vegetation.py"
```

The support check reads both halves of the actual packed mesh, verifies the four collision rows and excludes duplicate utility posts. The tree check compares raw seeded placements before visibility and wire trimming. In-game review is still required to confirm foliage, wire visibility and material contrast.
