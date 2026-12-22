#!/bin/bash
# Run one app at a time. An isolated capture never loads the player's save.
# Supply a fresh prefix to retain earlier evidence.
set -euo pipefail
cd "$(dirname "$0")/.."
key=${1:-"afterhours-$(date -u +%Y%m%dT%H%M%SZ)"}
[[ "$key" =~ ^[a-z0-9_-]+$ ]]
app='Amherst Afterhours.app'
codesign --verify --strict --deep "$app"
app="$PWD/$app"
# When the next revision changes active data, compare the signed app to its
# own source snapshot rather than asserting it has the new revision's map.
(
if [[ -d .cache/afterhours-release/Unity/Assets ]];then cd .cache/afterhours-release;fi
cmp "$app/Contents/Resources/Data/StreamingAssets/CastNotices.txt" Unity/Assets/StreamingAssets/CastNotices.txt
for file in world routes paint walks grading surface index;do
    cmp "$app/Contents/Resources/Data/StreamingAssets/Amherst/$file.bin" "Unity/Assets/StreamingAssets/Amherst/$file.bin"
done
node scripts/motor-check.mjs
node scripts/check-curbside.mjs
)
mkdir -p output/afterhours-study
p="${AMHERST_PYTHON:-.cache/alignment/tools/bin/python}"
"$p" scripts/check-traveler-mesh.py
"$p" scripts/check-traveler-poses.py
CAST_WINDOW=1 CAST_BLINK=1 scripts/check-cast.sh "$app" "$key-cast"
CAST_WINDOW=1 CAST_FILM=1 scripts/check-cast.sh "$app" "$key-film"
node scripts/check-cast-motion.mjs "$key-film"
# Timing is a separate run without capture or fixed-step input.
AMHERST_PREVIEW=afterhours scripts/verify-window.sh "$key-ride" -loopReturn
