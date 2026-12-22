#!/bin/bash
# Validate an already packaged native app in sequence with fresh output names.
set -euo pipefail
cd "$(dirname "$0")/.."
key=${1:-"daybreak-$(date -u +%Y%m%dT%H%M%SZ)"}
[[ "$key" =~ ^[a-z0-9-]+$ ]]
app="Amherst Daybreak.app"
codesign --verify --strict --deep "$app"
exe="$PWD/$app/Contents/MacOS/Amherst"
for f in world index kit grading walks paint routes surface;do
    cmp "$app/Contents/Resources/Data/StreamingAssets/Amherst/$f.bin" "Unity/Assets/StreamingAssets/Amherst/$f.bin"
done
function verify_native_views() {
    local folder="$key-$1"
    local root="$PWD/output/$folder"
    local log="$root/game.log"
    mkdir "$root"
    echo "Starting $folder"
    AMHERST_OUTPUT="$root" AMHERST_VIEWS="$PWD/scripts/$3.csv" AMHERST_WALK_TEST="$PWD/output/maple-study/probes.csv" \
        "$exe" -amherstTest -offscreenTour -timingProbe -checkPaint -force-metal -screen-fullscreen 0 -screen-width 320 -screen-height 180 -logFile "$log" "$2" >"$root/terminal.log" 2>&1
    grep '^AMHERST' "$log" >"$root/run.txt"
    if grep -Ei '^ERROR: Shader|Shader error:|Exception:|AMHERST failed|Unhandled Exception' "$log";then exit 1;fi
    if [[ "$2" == -wildwoodTour ]];then grep -q 'AMHERST Wildwood views complete' "$log";fi
    if [[ "$2" == -laneWalk ]];then grep -q 'AMHERST walking tour complete' "$log";fi
    node scripts/check-captures.mjs "$folder"
}
verify_native_views houses -gableTour daybreak-houses
verify_native_views school -wildwoodTour daybreak-houses
verify_native_views main -gableTour main-views
verify_native_views walk -laneWalk daybreak-houses
CAST_WINDOW=1 CAST_BLINK=1 scripts/check-cast.sh "$app" "$key-cast"
CAST_WINDOW=1 CAST_FILM=1 scripts/check-cast.sh "$app" "$key-film"
node scripts/check-cast-motion.mjs "$key-film"
AMHERST_PREVIEW=daybreak scripts/verify-window.sh "$key-ride" -loopReturn
