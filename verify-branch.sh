#!/bin/bash
# Keep screenshots and the 1080p real-time trip in separate player sessions.
# Every player uses the QA mode with saves disabled. Capture names must be new.
set -euo pipefail
cd "$(dirname "$0")/.."
prefix=${1:-"branch-$(date -u +%Y%m%dT%H%M%SZ)"}
mode=${2:-all}
[[ "$prefix" =~ ^[a-z0-9-]+$ ]] || exit 1
[[ "$mode" = all || "$mode" = frames || "$mode" = drive ]] || exit 1
codesign --verify --deep --strict 'Amherst Branch.app'
function capture_branch_frames(){
    local app="$1" key="$2" views="$3" test="$4"
    local folder="$PWD/output/$key"
    mkdir "$folder"
    AMHERST_OUTPUT="$folder" AMHERST_VIEWS="$PWD/scripts/$views" "$app/Contents/MacOS/Amherst" \
      -amherstTest -offscreenTour -timingProbe "$test" -force-metal -screen-fullscreen 0 \
      -screen-width 320 -screen-height 180 -logFile "$folder/game.log" >"$folder/terminal.log" 2>&1
    grep '^AMHERST' "$folder/game.log" >"$folder/run.txt"
    if grep -Eiq 'shader error:|Exception:|AMHERST failed|Unhandled' "$folder/game.log";then exit 1;fi
    node scripts/check-captures.mjs "$key"
}
if [[ "$mode" != frames ]];then
    AMHERST_PREVIEW=branch scripts/verify-window.sh "$prefix-trip" -branchDrive
    python3 scripts/check-handoffs.py "$prefix-trip" | tee "output/$prefix-trip/handoffs.txt"
    grep -q 'AMHERST tile mesh staging' "output/$prefix-trip/run.txt"
fi
if [[ "$mode" != drive ]];then
    codesign --verify --deep --strict 'Amherst Valley.app'
    for variant in Valley Branch;do
        capture_branch_frames "Amherst $variant.app" "$prefix-fixed-$variant" staging-views.csv -gableTour
    done
    node scripts/check-streaming.mjs "$prefix-fixed-Valley" "$prefix-fixed-Branch" | tee "output/$prefix-fixed-Branch/comparison.txt"
    if [[ "$mode" = all ]];then
        capture_branch_frames 'Amherst Branch.app' "$prefix-walk" montague-views.csv -branchCheck
        grep -q 'AMHERST mesh reuse passed' "output/$prefix-walk/run.txt"
        grep -q 'AMHERST branch passed' "output/$prefix-walk/run.txt"
    fi
fi
