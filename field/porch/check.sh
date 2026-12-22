#!/bin/bash
# Release acceptance reads the exact app and captures. Never changes saved state.
set -euo pipefail
cd "$(dirname "$0")/../../.."
export OPENBLAS_NUM_THREADS=1
p="${AMHERST_PYTHON:-.cache/alignment/tools/bin/python}"
c=scripts/field/porch
porch=.source-versions/porchlight-release-01
h=scripts/field/hearth
e=scripts/field/east
app="Amherst Porchlight.app"
prefix=porchlight-release
base=output/$prefix
"$p" -IB "$c/check.py" --player "$app"
(cd "$porch" && node "$c/build.mjs")
node "$c/owner-check.mjs" "$porch/Unity/Assets"
node "$c/check-feet.mjs" "$porch/Unity/Assets/Resources"
"$p" -IB "$c/check-ground.py" "$porch"
for key in loop paving steps supports detail distance drape home walk views weather film eastwalk; do
  log="$base-$key/game.log"
  grep -F "/$app/Contents/Resources/Data/Managed" "$log" >/dev/null
  grep -E '^AMHERST device .* Metal 1920x1080 offscreen=True' "$log"
  if grep -iE 'Shader error:|^ERROR: Shader|Exception:|AMHERST failed|AMHERST FilteredPaint fallback' "$log"; then exit 1; fi
  node scripts/check-captures.mjs "$prefix-$key"
done
node "$c/check-switch.mjs" --control "$porch"
node "$c/check-switch.mjs" "$base" "$porch"
node "$e/check-distance.mjs" "$base" "$porch"
node "$c/facade.mjs"
node "$c/check-near.mjs" walk home views eastwalk
node "$h/check-siding-views.mjs" "$base-views"
"$p" -IB "$h/support.py" "$base-walk"
for condition in day overcast rain mist dusk late-rain; do
  for camera in steps home; do test -s "$base-weather/$camera-$condition.png"; done
done
python3 -IB "$h/encode.py" "$base-film" --verify "$base-walk" --check-only
for mode in clean warm shots; do
  grep -F "/$app/Contents/Resources/Data/Managed" "output/porchlight-$mode/game.log" >/dev/null
  python3 -IB "$c/report.py" "output/porchlight-$mode"
done
python3 -IB "$e/drive.py" output/porchlight-shots
echo "Porchlight signed player, coverage, material and movement checks passed"
