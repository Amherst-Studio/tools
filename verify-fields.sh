#!/bin/bash
# Verify the current signed player. All routes use test mode and skip saves.
set -euo pipefail
cd "$(dirname "$0")/.."
key="${1:-grounds-$(date -u +%Y%m%dT%H%M%SZ)}"
[[ "$key" =~ ^[a-zA-Z0-9_-]+$ ]] || exit 1
mkdir -p .cache
codesign --verify --deep --strict Amherst.app
node scripts/check-fields.mjs
function checkSchoolGrounds(){
    local dir="$key-$1"
    local log="$PWD/.cache/$dir.log"
    mkdir "output/$dir"
    local flags=("$2")
    if [[ "$1" == approach ]];then flags+=(-bendCheck);fi
    AMHERST_OUTPUT="$PWD/output/$dir" Amherst.app/Contents/MacOS/Amherst -amherstTest -offscreenTour \
        -force-metal -screen-fullscreen 0 -screen-width 320 -screen-height 180 -logFile "$log" "${flags[@]}" \
        >".cache/$dir-terminal.log" 2>&1
    grep '^AMHERST' "$log" >"output/$dir/run.txt"
    grep -F "$3" "output/$dir/run.txt"
    if grep -Eq 'ERROR: Shader|Exception:|AMHERST failed' "$log";then exit 1;fi
    node scripts/check-captures.mjs "$dir"
    local photos=(output/"$dir"/*.png)
    [[ ${#photos[@]} == "$4" ]]
}
checkSchoolGrounds approach -fieldTour 'AMHERST school east bend complete' 5
checkSchoolGrounds paths -fieldWalk 'AMHERST three gates passed' 5
checkSchoolGrounds yard -fieldBus 'AMHERST school lot complete' 8
checkSchoolGrounds track -fieldTour 'AMHERST school grounds complete' 24
if [[ "${2:-}" == --drive ]];then
    scripts/verify-window.sh "$key-ride" -trackDrive
    node scripts/college-drive.mjs "$key-ride"
    node scripts/check-guided-turns.mjs --track "$key-ride"
fi
