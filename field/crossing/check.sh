#!/bin/bash
# Read-only Westgate release audit. No Unity instance, no saves and no live profiling.
set -euo pipefail
cd "$(dirname "$0")/../../.."
p="${AMHERST_PYTHON:-.cache/alignment/tools/bin/python}"
c=scripts/field/crossing
app=${1:-"Amherst Westgate.app"}
key=${2:-westgate}
ground=${3:-.cache/ramp-run/ground-5}
[[ "$key" =~ ^[a-z0-9-]+$ && "$app" == *.app && -d "$app" ]]
name=$(basename "$app" .app)
before=.source-versions/schoolyard-release-01/Unity/Assets
cmp Unity/Assets/StreamingAssets/Credits.txt "$app/Contents/Resources/Data/StreamingAssets/Credits.txt"
"$p" -IB "$c/check.py" --control --player "Amherst Schoolyard.app" >/dev/null
"$p" -IB "$c/check.py" --player "$app" >/dev/null
"$p" -IB "$c/crossing.py" --survey "$before" | cmp "$c/before.json" -
"$p" -IB "$c/crossing.py" --survey --target | cmp "$c/target.json" -
"$p" -IB "$c/crossing.py" --survey --fitted Unity/Assets >/dev/null
"$p" -IB "$c/check-contact.py" >/dev/null
"$p" -IB "$c/check-bend.py" --before .source-versions/crosswalk-control-01/Unity/Assets/StreamingAssets/Amherst
"$p" -IB "$c/guide-clearance.py"
"$p" -IB "$c/check-ramp-atlas.py" "$ground" Unity/Assets/Resources/DistantStreets.jpg >/dev/null
node "$c/check-route.mjs" --verify .
node "$c/check-warning.mjs" --packed >/dev/null
node scripts/field/packet.mjs | cmp scripts/field/signs.json -
node scripts/field/verify.mjs
for mode in drive views supplement walk film; do
  log="output/$key-$mode/game.log"
  grep -F "Mono path[0]" "$log" | grep -Fq "/$name.app/Contents/Resources/Data/Managed"
  grep -q '^AMHERST device .* Metal 1920x1080 offscreen=True' "$log"
  if grep -iE 'Shader error:|^ERROR: Shader|Exception:|AMHERST failed|Unhandled Exception|AMHERST FilteredPaint fallback' "$log"; then exit 1; fi
done
for mode in views supplement; do
  node "$c/contrast.mjs" "output/$key-$mode" "output/$key-$mode/matched/$mode.csv"
done
node "$c/compare.mjs" --inspect "output/$key-views" "output/$key-views/matched/views.csv"
node "$c/review.mjs" "output/$key-walk" >/dev/null
grep '^AMHERST Wildwood ramp drive passed raised=True' "output/$key-drive/game.log"
python3 -B "$c/encode.py" "output/$key-film" --verify "output/$key-walk" --check-only
echo "Checked $name against Schoolyard and $key captures."
