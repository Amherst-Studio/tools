#!/bin/bash
# Local campus regression. Game test mode suppresses save writes and postcards.
set -euo pipefail
cd "$(dirname "$0")/.."
key="${1:-campuses-$(date -u +%Y%m%dT%H%M%SZ)}"
[[ "$key" =~ ^[a-zA-Z0-9_-]+$ ]] || { echo 'Use a short capture name'; exit 1; }
mkdir -p .cache
mkdir "output/$key" "output/$key-art"
npm run check:map >"output/$key/geometry.txt"
scripts/unity.sh build >".cache/$key-build.log" 2>&1
if grep -Eq 'Shader error|error CS[0-9]+' .cache/editor-Mac.log; then
    echo 'Check errors in .cache/editor-Mac.log'
    exit 1
fi
codesign --verify --deep --strict Amherst.app
function runCampusCheck(){
    local name="$1"
    shift
    export AMHERST_OUTPUT="$PWD/output/$name"
    local log="$PWD/.cache/$name.log"
    Amherst.app/Contents/MacOS/Amherst -amherstTest -offscreenTour -force-metal \
        -screen-width 320 -screen-height 180 -screen-fullscreen 0 -logFile "$log" "$@" \
        >".cache/$name-terminal.log" 2>&1
    grep '^AMHERST' "$log" | tee "$AMHERST_OUTPUT/run.txt"
    if grep -Eq '^ERROR: Shader|Exception:|AMHERST failed' "$log";then exit 1;fi
}
runCampusCheck "$key-art" -artTour -driveCampuses
grep -q 'AMHERST campus ride 4' "output/$key-art/run.txt"
python3 scripts/campus-report.py "$key-art"
runCampusCheck "$key"
grep -q 'AMHERST passed driving' "output/$key/run.txt"
node scripts/check-captures.mjs "$key-art" "$key"
