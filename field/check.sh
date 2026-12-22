#!/bin/bash
# Compare the latest signed Schoolyard player and the historical Wildwood control.
set -euo pipefail
cd "$(dirname "$0")/../.."
report=${1:?Choose a fresh report directory}
player=${2:?Pass the signed Schoolyard player}
p=${AMHERST_PYTHON:-.cache/alignment/tools/bin/python}
mkdir "$report"
"$p" -IB scripts/field/check.py --control --player 'Amherst Wildwood.app' >"$report/baseline.json"
"$p" -IB scripts/field/check.py --player "$player" >"$report/scope.json"
"$p" -IB scripts/wildwood/build-west.py --check scripts/wildwood/walk-west.json --laser >"$report/registration.log"
"$p" -IB scripts/wildwood/calibrate.py --sources >"$report/controls.json"
"$p" -IB scripts/wildwood/audit-west.py "$player/Contents/Resources/Data" >"$report/coverage.json"
"$p" -IB scripts/wildwood/audit-west.py .source-versions/wildwood-release-02/Unity/Assets >"$report/prior.json"
"$p" -IB scripts/field/check-coverage.py >"$report/lines.json"
"$p" -IB scripts/field/check-school-route.py >"$report/route.json"
# Pin the reviewed west update in addition to the historical atlas control.
echo '9cfe11b43f4381410bc4ff24e07f64423d8b90f43b488bc40d3021dd41b1e961  Unity/Assets/Resources/DistantStreets.jpg' | shasum -a 256 -c - >"$report/atlas.log"
node scripts/field/packet.mjs | cmp scripts/field/signs.json -
node scripts/field/verify.mjs >"$report/posts.log"
node scripts/wildwood/check-shrubs.mjs --packed >"$report/shrubs.log"
node scripts/wildwood/table-test.mjs --packed >"$report/tables.log"
for id in wildwood/check-route wildwood/check-legacy-bus wildwood/check-west wildwood/check-kit check-wildwood-flag check-wildwood-island check-wildwood-glass; do
  node "scripts/$id.mjs" >"$report/${id##*/}.log"
done
for id in wildwood/check-lane wildwood/check-cars wildwood/check-paint check-wildwood-ground; do
  "$p" -B "scripts/$id.py" >"$report/${id##*/}.log"
done
"$p" -B scripts/check-wildwood-ground.py --paint .cache/grove-map/paint/paint.bin >"$report/verges.log"
node scripts/field/compare.mjs --inspect --baseline >"$report/control-views.log"
echo "Verified signed packs, school controls, path coverage, planting, signs, paint and retained fixtures."
