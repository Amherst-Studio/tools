#!/bin/bash
# Validate an already packaged native app in sequence with fresh output names.
set -euo pipefail
cd "$(dirname "$0")/.."
key=${1:-"pavement-$(date -u +%Y%m%dT%H%M%SZ)"}
[[ "$key" =~ ^[a-z0-9-]+$ ]]
profile=${AMHERST_PREVIEW:-pavement}
case "$profile" in
 pavement) app="Amherst Pavement.app";;
 grove) app="Amherst Grove.app";;
 drive-court) app="Amherst Court Drive.app";;
 east) app="Amherst East Court.app";;
 court) app="Amherst Courtyard.app";;
 park) app="Amherst Village Park.app";;
 homeward) app="Amherst Homeward.app";;
 *) echo "Unknown player" >&2; exit 1;;
esac
codesign --verify --strict --deep "$app"
exe="$PWD/$app/Contents/MacOS/Amherst"
for f in world index kit grading overpasses girders walks paint routes surface;do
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
    if [[ "$3" == pavement-views ]];then grep -q 'AMHERST Cherry orchard contact passed 69 retained, 7 masked' "$log";fi
    if [[ "$2" == -wildwoodTour ]];then grep -q 'AMHERST Wildwood views complete' "$log";fi
    if [[ "$2" == -laneWalk ]];then grep -q 'AMHERST walking tour complete' "$log";fi
    if [[ "$2" == -laneWalk ]];then grep -q "AMHERST pavement 315 clear and descending landing samples" "$log"; grep -q "AMHERST south return 576 paved wheel samples" "$log";fi
    node scripts/check-captures.mjs "$folder"
}
if [[ "$profile" == grove ]];then
    verify_native_views grove -gableTour exit-court/3515
    node scripts/exit-court/check-render.mjs "output/$key-grove"
    verify_native_views extra -gableTour exit-court/3515-extra
    node scripts/exit-court/grove-pairs.mjs "output/$key-pairs" "output/$key-grove" "output/$key-extra"
    bash scripts/exit-court/grove-run.sh "$app" "$key-spur" spur
    if [[ "${AMHERST_GROVE_FILM:-0}" == 1 ]];then
        bash scripts/exit-court/grove-run.sh "$app" "$key-trip" film
        bash scripts/exit-court/grove-encode.sh "output/$key-trip"
    fi
    profile=drive-court
fi
if [[ "$profile" == drive-court ]];then
    verify_native_views exit -gableTour exit-court/exit
    node scripts/exit-court/exit-lenses.mjs "output/$key-exit"
    profile=east
fi
if [[ "$profile" == east ]];then
    verify_native_views east -gableTour next-court/east-court
    node scripts/next-court/native-report.mjs "output/$key-east"
    verify_native_views wing -gableTour next-court/east-detail
    verify_native_views bays-east -gableTour next-court/east-lot
    profile=court
fi
if [[ "$profile" == court ]];then
    verify_native_views front -gableTour court/first-court
    node scripts/court/native-report.mjs "output/$key-front"
    verify_native_views detail -gableTour court/extra
    verify_native_views steps -gableTour court/supplement
fi
if [[ "$profile" == park || "$profile" == court ]];then
    verify_native_views bays -gableTour park/views
    verify_native_views access -gableTour park/access
    verify_native_views boarding -gableTour park/boarding
    scripts/park/drive.sh "$app" "$key"
fi
if [[ "$profile" == homeward || "$profile" == park || "$profile" == court ]];then
    verify_native_views 175 -gableTour homeward/views
    verify_native_views loop -gableTour loopfront-views
    AMHERST_LOT_REPORT="output/$key-loop" "${AMHERST_PYTHON:-.cache/alignment/tools/bin/python}" -B scripts/check-loopfront.py "output/$key-loop/run.txt"
fi
verify_native_views street -gableTour pavement-views
verify_native_views houses -gableTour daybreak-houses
verify_native_views school -wildwoodTour daybreak-houses
verify_native_views main -gableTour main-views
verify_native_views walk -laneWalk daybreak-houses
if [[ "$profile" == homeward || "$profile" == park || "$profile" == court ]];then grep -q 'AMHERST home 99 garage approaches clear' "output/$key-walk/run.txt";fi
scripts/pavement/replay.sh "$app" "$key-wheels"
window=1
if [[ "${2:-}" == --offscreen ]];then window=0;fi
CAST_WINDOW="$window" CAST_BLINK=1 scripts/check-cast.sh "$app" "$key-cast"
CAST_WINDOW="$window" CAST_FILM=1 scripts/check-cast.sh "$app" "$key-film"
node scripts/check-cast-motion.mjs "$key-film"
if [[ "$window" == 0 ]];then
    echo "Offscreen checks complete. No HUD or foreground benchmark requested."
    exit 0
fi
profile=${AMHERST_PREVIEW:-pavement}
AMHERST_PREVIEW="$profile" scripts/verify-window.sh "$key-manual" -manualRide
AMHERST_PREVIEW="$profile" scripts/verify-window.sh "$key-ride" -loopReturn
