#!/bin/bash
# Recompute the native reviews from one prefix without re-running the game.
set -euo pipefail
cd "$(dirname "$0")/../.."
key=${1:?Supply a prefix such as field-final}
report=${2:?Supply a fresh review directory}
[[ "$key" =~ ^[a-z0-9-]+$ ]]
d="output/$key"
mkdir "$report"
node scripts/field/compare.mjs "$report/pairs" "$d-field" "$d-posts" "$d-extras" "$d-bikes" >"$report/poses.json"
for model in gt coupe;do cmp "$d-plain/wild-$model.csv" "$d-lines/wild-$model.csv";done
grep -q '^AMHERST FilteredPaint original=662 support=1084' "$d-lines/game.log"
if grep -q '^AMHERST FilteredPaint' "$d-plain/game.log";then echo "Control paint changed" >&2; exit 1;fi
node scripts/field/sweep.mjs "$d-plain" "$d-lines" >"$report/motion.jsonl"
node scripts/field/measure.mjs "$d-lines" "$d-plain" >"$report/stills.jsonl"
node scripts/wildwood/check-edge.mjs output/wildwood-final-drive "$d-lines" >"$report/edge.json"
node scripts/field/glass.mjs output/wildwood-final "$d" >"$report/glass.csv"
node scripts/wildwood/check-render.mjs "$d-ground" >"$report/ground.json"
for route in original surveyed original-return surveyed-return;do
  grep "^AMHERST school path passed" "$d-$route/game.log" >>"$report/school.log"
done
test -s "$d-route/walk.mp4"
python3 scripts/field/encode.py "$d-route" --check-only --verify output/field-trial-west/field-walk.csv >"$report/clip.json"
node scripts/exit-court/check-render.mjs "$d-grove" >"$report/grove.log"
node scripts/wildwood/retained.mjs output/grove-final "$d" >"$report/retained.json"
node scripts/wildwood/retained.mjs output/wildwood-final "$d" --wildwood >"$report/wildwood.json"
grep -q '^AMHERST wheel replay passed' "$d-wheels/game.log"
echo "Inspected motion, route, school, crossing, door, home and court captures. Review the comparisons in $report."
