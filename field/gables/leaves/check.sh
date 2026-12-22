#!/bin/bash
# Use the full project root as cwd. All operations read-only.
set -euo pipefail
d=$(dirname "$0")
r=${1:?Supply the candidate Resources path}
m=${2:?Supply private-gables.json from the matched BFR2 generator}
y=${3:-"$r/YardSurface.bytes"}
b=${4:-"$d/BendLeaves.bytes"}
p=${GIS_PYTHON:-python3}
node "$d/leaves.mjs" "$r" "$b"
"$p" -IB "$d/verify-transfers.py" --resources "$r" --manifest "$m" --yard "$y" --index "$b"
if [ -n "${5:-}" ]; then
  node "$d/verify-stroll.mjs" "$r" "$5"
else
  node "$d/verify-stroll.mjs" "$r"
fi
