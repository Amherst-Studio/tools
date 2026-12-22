#!/bin/bash
# Verify actual installed files, signed bundle and captured player output.
set -euo pipefail
cd "$(dirname "$0")/../../.."
p="${AMHERST_PYTHON:-.cache/alignment/tools/bin/python}"
c=scripts/field/hearth
app=${1:-"Amherst Hearth.app"}
prefix=${2:-hearth-verified}
[[ "$prefix" =~ ^[a-z0-9-]+$ && "$app" = *.app ]]
codesign --verify --deep --strict "$app"
python3 -IB scripts/check-unityfs.py "$app"
"$p" -IB "$c/check.py" --player "$app"
node "$c/build.mjs" --check
node "$c/negative.mjs"
node "$c/check-garage.mjs"
"$p" -IB "$c/measure-hearth.py"
"$p" -IB "$c/check-2428.py"
"$p" -IB "$c/check-oval.py" --assets Unity/Assets
OPENBLAS_NUM_THREADS=1 "$p" -IB "$c/check-meadow.py"
"$p" -IB "$c/check-glass.py"
"$p" -IB "$c/check-siding.py"
base="output/$prefix"
for k in views extra home weather walk film;do
  dir="$base-$k"
  grep -F "/${app##*/}/Contents/Resources/Data/Managed" "$dir/game.log" > /dev/null
  grep -E '^AMHERST device .* Metal 1920x1080 offscreen=True' "$dir/game.log"
  node scripts/check-captures.mjs "$prefix-$k"
done
for condition in day overcast rain mist dusk late-rain;do
  for camera in home steps;do test -s "$base-weather/$camera-$condition.png";done
done
OPENBLAS_NUM_THREADS=1 "$p" -IB "$c/support.py" "$base-walk"
node "$c/compare.mjs" --inspect "$base"
node "$c/check-siding-views.mjs" "$base-views"
python3 -IB "$c/encode.py" "$base-film" --verify "$base-walk" --check-only
echo "Hearth signed player and field tests passed"
