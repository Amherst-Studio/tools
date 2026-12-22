#!/bin/bash
# Read-only against one signed candidate, immutable source and full capture folders.
set -euo pipefail
cd "$(dirname "$0")/../../.."
export OPENBLAS_NUM_THREADS=1
p="${AMHERST_PYTHON:-.cache/alignment/tools/bin/python}"
c=scripts/field/east
east=.source-versions/eastbank-release-01
app=${1:-"Amherst Eastbank.app"}
prefix=${2:-eastbank-release}
[[ "$prefix" =~ ^[a-z0-9-]+$ && "$app" = *.app ]]
codesign --verify --deep --strict "$app"
python3 -IB scripts/check-unityfs.py "$app"
"$p" -IB "$c/check.py" --player "$app"
"$p" -IB "$c/negative.py" --after "$east"
"$p" -IB "$c/check4571.py" "$east/Unity/Assets/Resources"
"$p" -IB "$c/check-stack.py" "$east/Unity/Assets/Resources"
"$p" -IB "$c/check-garden.py" "$east"
node "$c/check-trim.mjs" --assets "$east/Unity/Assets"
node "$c/check-deck.mjs" --assets "$east/Unity/Assets"
# The LOD check reads both the archived meshes and their C# consumers.
(cd "$east" && node "$c/check-lod.mjs" && node "$c/check-support.mjs")
node "$c/check-occupancy.mjs" "$east"
base=output/$prefix
for k in views extra detail distance rear drape climb weather walk film drive;do
  dir="$base-$k"
  grep -F "/${app##*/}/Contents/Resources/Data/Managed" "$dir/game.log" >/dev/null
  grep -E '^AMHERST device .* Metal 1920x1080 offscreen=True' "$dir/game.log"
  if grep -iE 'Shader error:|^ERROR: Shader|Exception:|AMHERST failed|AMHERST FilteredPaint fallback' "$dir/game.log"; then exit 1; fi
  node scripts/check-captures.mjs "$prefix-$k"
done
node "$c/compare.mjs" --inspect "$base"
node "$c/check-axis.mjs" "$base-views"
node "$c/check-distance.mjs" "$base" "$east"
node "$c/check-weather.mjs" "$base-weather"
node "$c/check-rail.mjs" "$base-climb"
python3 -IB "$c/check-rear-walk.py" "$base-climb"
python3 -IB "$c/drive.py" "$base-drive"
python3 -IB "$c/encode.py" "$base-film" --verify "$base-walk" --check-only
echo "Eastbank signed Mac player and field checks passed"
