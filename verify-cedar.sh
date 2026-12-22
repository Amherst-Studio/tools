#!/bin/bash
# Run each camera tour separately from the paced 1080p drive.
set -euo pipefail
cd "$(dirname "$0")/.."
prefix=${1:-"cedar-$(date -u +%Y%m%dT%H%M%SZ)"}
mode=${2:-all}
[[ "$prefix" =~ ^[a-z0-9-]+$ ]]
[[ "$mode" = all || "$mode" = frames || "$mode" = drive ]]
app='Amherst Cedar.app'
codesign --verify --deep --strict "$app"
function capture_cedar_frames(){
    local view=$1 key=$2 expected=$3
    local folder="$PWD/output/$key"
    mkdir "$folder"
    AMHERST_OUTPUT="$folder" AMHERST_VIEWS="$PWD/scripts/$view-views.csv" "$app/Contents/MacOS/Amherst" \
      -amherstTest -offscreenTour -timingProbe -gableTour -checkPaint -force-metal -screen-fullscreen 0 \
      -screen-width 320 -screen-height 180 -logFile "$folder/game.log" >"$folder/terminal.log" 2>&1 || {
        grep -E 'AMHERST failed|Exception:' "$folder/game.log"
        return 1
    }
    grep '^AMHERST' "$folder/game.log" >"$folder/run.txt"
    if grep -E 'Shader error:|Exception:|AMHERST failed' "$folder/game.log"; then return 1; fi
    node scripts/check-captures.mjs "$key"
    local shots=("$folder"/*.png)
    [[ ${#shots[@]} = "$expected" ]]
}
if [[ "$mode" != drive ]]; then
    node scripts/check-orchard.mjs
    capture_cedar_frames orchard "$prefix-yards" 19
    grep 'AMHERST outdoor lots .* 0 blocked 0 offsets .* 5 trunks' "output/$prefix-yards/run.txt"
    capture_cedar_frames loopfront "$prefix-street" 22
    .cache/alignment/tools/bin/python scripts/check-loopfront.py "output/$prefix-street/run.txt" --cedar
fi
if [[ "$mode" != frames ]]; then
    AMHERST_PREVIEW=cedar scripts/verify-window.sh "$prefix-ride" -loopReturn
fi
