# Lookout on Apple Silicon

[Play Lookout](../../../Amherst%20Lookout.app) · [Main and Whitney](../../../output/junction-lookout-views/junction-from-north.png) · [Cherry Lane](../../../output/lookout-replay/arrival.png)

## Same camera across two builds

| Camera | Junction | Lookout |
| --- | --- | --- |
| West of Main and Whitney, distant | [Earlier paths](../../../output/junction-verified-seam/junction-outer-west.png) | [Restored paths](../../../output/junction-lookout-seam/junction-outer-west.png) |
| Same camera 20 cm further east | [Earlier detail](../../../output/junction-verified-seam/junction-inner-west.png) | [Current detail](../../../output/junction-lookout-seam/junction-inner-west.png) |
| From South Whitney, distant | [Earlier paths](../../../output/junction-verified-seam/junction-outer-south.png) | [Restored paths](../../../output/junction-lookout-seam/junction-outer-south.png) |
| Same camera 20 cm further north | [Earlier detail](../../../output/junction-verified-seam/junction-inner-south.png) | [Current detail](../../../output/junction-lookout-seam/junction-inner-south.png) |

These are elevated telephoto inspection views. Normal play uses the [street camera](../../../output/junction-lookout-drive/junction-gt-south-sign.png) or [third-person camera](../../../output/junction-lookout-walk/junction-foot-west-middle.png). The two [Junction movies](README.md) were recorded before this distance change. Six movement and traffic traces in Lookout matched the Junction traces byte for byte.

## What changed

The old image was too soft to keep the sidewalk ends legible when a detailed 144 m cell unloaded. Copying the near geometry would leave it suspended over or buried in the distant terrain. [The generator](walk-lod.mjs) splits the near surfaces on the same diagonals as each distant terrain grid. It retains the four town walk outlines and their material coordinates. [The player](../../../Unity/Assets/Amherst/JunctionApproach.cs) selects the mesh for the published grid, skips active foreground cells and culls offscreen bounds. The packet is 51,166 bytes. There are six indexed meshes across two owners and three grid spacings, with at most two submitted in a frame.

The signed Lookout checks include both stop approaches, map searches, traffic yield zones, the two properties, 33 matched street views, 14 walk stills, 20 driving stills and nine distance views. The signed [keyboard replay](../../../output/lookout-replay/run.txt) traveled 135.75 m through 1,133 updates. The 1,090 moving samples stayed grounded. The inputs go through normal keyboard and vehicle code. This is a scripted, fixed-time test rendered offscreen at 1920 × 1080. It cannot verify live frame pacing, GPU headroom or input latency.

### Verification

~~~sh
npm run check:lookout
npm run check:junction
bash scripts/pavement/replay.sh "Amherst Lookout.app" lookout-replay-repeat
PARK_PLAYER="Amherst Lookout.app" npm run check:park -- output/park-lookout-repeat
~~~

Use a new output name on each replay. [The signed source guard](check.py) compares Whitney, Junction and Lookout separately. [The geographic check](check-walk-lod.py) covers 144 owner and viewer combinations. [The camera check](check-walk-seam.mjs) also requires the former release to fail its six visible-surface tests.

### Open issues

Distant roads and private drives still soften, and some signs appear only at closer range. The camera pairs show settled states. A brief gap may be possible when the old tile retires before the next terrain mesh is published. It needs a moving-camera check. Keep the published and active cell identities separate during that test. The [property records](README.md) describe unresolved exterior details and survey dates.
