#!/bin/bash
# Read-only. The replay and film use scripted input at a fixed timestep.
set -euo pipefail
cd "$(dirname "$0")/../../.."
export OPENBLAS_NUM_THREADS=1
p="${AMHERST_PYTHON:-.cache/alignment/tools/bin/python}"
c=scripts/field/ridge
ridge=.source-versions/ridgewalk-release-01
app=${1:-"Amherst Ridgewalk.app"}
prefix=${2:-ridge-release}
[[ "$prefix" =~ ^[a-z0-9-]+$ && "$app" = *.app ]]
codesign --verify --deep --strict "$app"
python3 -IB scripts/check-unityfs.py "$app"
"$p" -IB "$c/check.py" --player "$app"
"$p" -IB "$c/guard63.py" --before .source-versions/hearth-release-01 --after "$ridge"
"$p" -IB "$c/negative63.py" --after "$ridge"
"$p" -IB "$c/yard.py" | cmp - "$c/yard.json"
"$p" -IB "$c/check-site.py"
"$p" -IB "$c/compare-height.py" "$ridge/Unity/Assets"
"$p" -IB "$c/check-stems.py"
"$p" -IB "$c/check-garden.py" "$ridge/Unity/Assets"
"$p" -IB "$c/check-rear.py"
for check in check check-joinery check-lod check-support check-yard; do
    node "$c/$check.mjs" "$ridge"
done
base="output/$prefix"
for k in views extra detail distance rear climb weather walk film drive;do
  dir="$base-$k"
  grep -F "/${app##*/}/Contents/Resources/Data/Managed" "$dir/game.log" >/dev/null
  grep -E '^AMHERST device .* Metal 1920x1080 offscreen=True' "$dir/game.log"
  if grep -iE 'Shader error:|^ERROR: Shader|Exception:|AMHERST failed|AMHERST FilteredPaint fallback' "$dir/game.log"; then exit 1; fi
  node scripts/check-captures.mjs "$prefix-$k"
done
node "$c/compare.mjs" --inspect "$base"
node "$c/check-treads.mjs" "$base-rear"
node "$c/check-weather.mjs" "$base-weather"
node "$c/check-distance.mjs" "$base-distance"
node "$c/check-edges.mjs" "$base-distance"
python3 -IB "$c/check-rear-walk.py" "$base-climb"
python3 -IB "$c/drive.py" "$base-drive"
python3 -IB "$c/encode.py" "$base-film" --verify "$base-walk" --check-only
echo "Ridgewalk signed Mac player and field checks passed"
