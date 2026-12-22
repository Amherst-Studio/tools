#!/bin/bash
# Offline acceptance from packaged assets and player evidence. GPU coverage
# is a separate exit status in timing.py, never averaged over missing data.
set -euo pipefail
cd "$(dirname "$0")/../../.."
export OPENBLAS_NUM_THREADS=1
p="${AMHERST_PYTHON:-.cache/alignment/tools/bin/python}"
c=scripts/field/gables
prior=scripts/field/bend
app="Amherst Gables.app"
base=output/gables-release
"$p" -IB "$c/check.py" --control --player "Amherst Bend.app"
"$p" -IB "$c/check.py" --player "$app"
"$p" -IB "$c/check-distance.py"
"$p" -IB "$prior/check-fronts-runtime.py"
"$p" -IB "$prior/check-horizon.py"
checklog(){
  grep -F "/$2/Contents/Resources/Data/Managed" "output/$1/game.log" > /dev/null
  grep -qE '^AMHERST device .* Metal 1920x1080 offscreen=True' "output/$1/game.log"
  if grep -iE 'Shader error:|^ERROR: Shader|Exception:|AMHERST failed|AMHERST FilteredPaint fallback' "output/$1/game.log";then exit 1;fi
}
for key in front deck stair radius joint reverse road throat tile damp-tile binder walk wet-detail; do
  checklog "gables-release-$key" "$app"
  node scripts/check-captures.mjs "gables-release-$key"
done
for key in front deck stair rear;do
  checklog "gables-before-$key" "Amherst Bend.app"
  node scripts/check-captures.mjs "gables-before-$key"
done
node "$c/check-views.mjs" --control --stair
node "$c/check-views.mjs" "$base" --stair
node "$prior/check-views.mjs" "$base" --reverse
"$p" -IB "$prior/check_binder.py" --after "$base-binder"
"$p" -IB "$prior/check_edge.py" --after "$base-binder"
python3 -IB scripts/field/stroll/encode.py "$base-walk" --trace-only
grep -F 'AMHERST Stroll rain active wet=1.000' "$base-wet-detail/run.txt"
for mode in release-clean release-warm release-shots repeat-clean;do
  checklog gables-$mode "$app"
  python3 -IB scripts/field/porch/report.py "output/gables-$mode"
done
python3 -IB scripts/field/east/drive.py "$base-shots"
node "$prior/check-lap.mjs" "$base"
echo 'Signed Gables, house continuity, exposed paving, 42 m walk and 195 m route verified.'
echo 'Check timing coverage separately with python3 -IB scripts/field/gables/timing.py --repeat-clean output/gables-repeat-clean'
