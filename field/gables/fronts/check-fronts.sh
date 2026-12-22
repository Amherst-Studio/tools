#!/bin/bash
# BFR2 offline replay. Run from the project root with the proposed Cherry
# and LoopPackets assets, proposed leaf index, and a NEW study directory.
# No active game project source or resource is opened for writing.
set -euo pipefail
d=$(cd "$(dirname "$0")" && pwd)
resources=${1:?Path to proposed Unity/Assets/Resources}
leaf=${2:?Path to the revised BendLeaves.bytes}
scratch=${3:?Fresh workspace directory under .cache}
baseline=.source-versions/bend-release-01
assets=$baseline/Unity/Assets
py=${PYTHON:-.cache/alignment/tools/bin/python}
test -f "$resources/Cherry.bytes"
test -f "$resources/LoopPackets.bytes"
test -f "$leaf"
"$py" -IB - "$scratch" <<'PY'
from pathlib import Path
import sys
here=Path(sys.argv[1]).resolve()
if Path('.cache').resolve() not in here.parents:
    raise SystemExit('Study output must be under .cache')
here.mkdir()
PY
cs=$scratch/Unity/Assets/Amherst
mkdir -p "$cs"
for name in Stroll BendFronts Neighborhood Skyline; do
    cp "$assets/Amherst/$name.cs" "$cs/"
done
(cd "$scratch" && patch -p1 < "$d/hooks.patch")
node "$d/replay.mjs" "$resources" "$assets/Resources" "$scratch/BendFronts.bytes"
node "$d/check-mapping.mjs" "$resources" "$scratch/BendFronts.bytes"
"$py" -IB "$d/check-fronts-runtime.py" "$resources/.." "$cs" "$scratch/BendFronts.bytes" "$leaf"
"$py" -IB "$d/check-fronts.py" "$resources/.." "$scratch/BendFronts.bytes" "$assets"
