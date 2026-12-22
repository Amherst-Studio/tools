#!/bin/bash
# Capture ground without rendering the screen, accepting input or writing saves.
set -euo pipefail
cd "$(dirname "$0")/.."
app=${1:-"Amherst Crossroads.app"}
export AMHERST_GROUND=${AMHERST_GROUND:-.cache/verges/survey}
if [[ -e "$AMHERST_GROUND/cells.csv" || -e "$AMHERST_GROUND/source.json" || -e "$AMHERST_GROUND/base.rgba" ]]; then
 echo "Choose a new AMHERST_GROUND folder. A survey already exists in $AMHERST_GROUND." >&2
 exit 1
fi
codesign --verify --deep --strict "$app"
diff -qr -x '*.meta' "$app/Contents/Resources/Data/StreamingAssets/Amherst" Unity/Assets/StreamingAssets/Amherst
mkdir -p "$AMHERST_GROUND"
export AMHERST_OUTPUT="$(cd "$AMHERST_GROUND" && pwd)"
node scripts/verge-cells.mjs --survey-plan
log="$AMHERST_OUTPUT/game.log"
"$app/Contents/MacOS/Amherst" -amherstTest -offscreenTour -timingProbe -groundSurvey \
 -force-metal -screen-fullscreen 0 -screen-width 320 -screen-height 180 -logFile "$log" \
 >"$AMHERST_OUTPUT/terminal.log" 2>&1
if grep -Ei 'shader error:|Exception:|AMHERST failed|Unhandled' "$log";then exit 1;fi
grep 'AMHERST ground survey passed' "$log"
test "$(wc -c <"$AMHERST_OUTPUT/base.rgba")" -eq "$(( $(wc -l <"$AMHERST_OUTPUT/cells.csv") * 262144 ))"
