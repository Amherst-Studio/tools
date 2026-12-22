#!/bin/bash
# Check the current pack. Keep historical comparisons against the signed release.
set -euo pipefail
cd "$(dirname "$0")/../.."
report=${1:?Choose a new report directory}
player=${2:?Pass a locally signed Mac application}
p=${AMHERST_PYTHON:-.cache/alignment/tools/bin/python}
mkdir "$report"
"$p" -B scripts/wildwood/calibrate.py --sources >"$report/controls.json"
"$p" -B scripts/wildwood/check-pack.py --player "$player" |tee "$report/scope.json"
node scripts/wildwood/table-test.mjs --packed >"$report/tables.log"
for id in wildwood/check-route wildwood/check-legacy-bus wildwood/check-west wildwood/check-kit check-wildwood-flag check-wildwood-island check-wildwood-glass; do
  node "scripts/$id.mjs" >"$report/${id##*/}.log"
done
for id in wildwood/check-lane wildwood/check-cars wildwood/check-paint check-wildwood-ground; do
  "$p" -B "scripts/$id.py" >"$report/${id##*/}.log"
done
node scripts/wildwood/pairs.mjs --inspect --baseline >"$report/control-views.log"
echo "Wildwood geometry, materials, lane, cars, paint, school, walk and previous player checked."
