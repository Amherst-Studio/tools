#!/bin/bash
# Run on Apple Silicon with this project closed in the editor. Never touches game saves.
set -euo pipefail
cd "$(dirname "$0")/.."
key="${1:-$(date -u +%Y%m%dT%H%M%SZ)}"
[[ "$key" =~ ^[a-zA-Z0-9_-]+$ ]] || { echo "Use a short capture name";exit 1; }
mkdir -p .cache
mkdir "output/$key" "output/$key-art" "output/$key-light"
npm run check:map >"output/$key/geometry.txt"
scripts/unity.sh build >".cache/$key-build.log" 2>&1
if grep -Eq 'Shader error|error CS[0-9]+' .cache/editor-Mac.log;then
    echo "Check errors in .cache/editor-Mac.log";exit 1
fi
codesign --verify --deep --strict Amherst.app
function checkAmherstScene(){
    name="$1";shift
    export AMHERST_OUTPUT="$PWD/output/$name"
    logfile="$PWD/.cache/$name.log"
    Amherst.app/Contents/MacOS/Amherst -amherstTest -offscreenTour -screen-width 320 -screen-height 180 -screen-fullscreen 0 -force-metal -logFile "$logfile" "$@" >".cache/$name-terminal.log" 2>&1
    grep '^AMHERST' "$logfile" | tee "$AMHERST_OUTPUT/run.txt"
    if grep -Eq '^ERROR: Shader|Exception:|AMHERST failed' "$logfile";then exit 1;fi
}
checkAmherstScene "$key-art" -artTour
checkAmherstScene "$key" -realtimeRide
grep -q 'AMHERST passed driving' "output/$key/run.txt"
node scripts/check-captures.mjs "$key-art" "$key"
python3 scripts/drive-report.py "$key" | tee "output/$key/timings.txt"
checkAmherstScene "$key-light" -lightCheck -manualDrive
node scripts/lighting.mjs "$key-light" | tee "output/$key-light/test.txt"
