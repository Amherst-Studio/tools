#!/bin/bash
# Each mode runs one independent player with no access to live progress.
set -euo pipefail
cd "$(dirname "$0")/../.."
app=${1:?Supply a signed Amherst player}
key=${2:?Choose a fresh capture key}
mode=${3:?Use views, ground, classroom, bikes, walk, film, drive, school, 175, street or houses}
[[ "$key" =~ ^[a-z0-9-]+$ && "$app" = *.app ]]
[[ "$app" = /* ]] || app="$PWD/$app"
codesign --verify --deep --strict "$app"
name=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleExecutable' "$app/Contents/Info.plist")
exe="$app/Contents/MacOS/$name"
[[ -x "$exe" ]]
export AMHERST_OUTPUT="$PWD/output/$key"
args=(-amherstTest -offscreenTour -timingProbe -force-metal -screen-fullscreen 0 -screen-width 320 -screen-height 180)
case "$mode" in
  175) export AMHERST_VIEWS="$PWD/scripts/homeward/views.csv";args+=(-gableTour -checkPaint);;
  street) export AMHERST_VIEWS="$PWD/scripts/pavement-views.csv";args+=(-gableTour -checkPaint);;
  houses) export AMHERST_VIEWS="$PWD/scripts/daybreak-houses.csv";args+=(-gableTour -checkPaint);;
  bikes) export AMHERST_VIEWS="$PWD/scripts/wildwood/bikes.csv";args+=(-gableTour);;
  classroom) export AMHERST_VIEWS="$PWD/scripts/wildwood/classroom.csv";args+=(-gableTour);;
  views) export AMHERST_VIEWS="$PWD/scripts/wildwood/views.csv";args+=(-gableTour);;
  ground) export AMHERST_VIEWS="$PWD/scripts/wildwood/ground-views.csv";args+=(-gableTour);;
  walk) args+=(-wildWalk);;
  film) args+=(-wildWalk -wildWalkFilm);;
  drive) args+=(-wildDrive);;
  school) args+=(-wildwoodTour);;
  *) exit 2;;
esac
mkdir "$AMHERST_OUTPUT"
log="$AMHERST_OUTPUT/game.log"
"$exe" "${args[@]}" -logFile "$log" > "$AMHERST_OUTPUT/terminal.log" 2>&1
grep '^AMHERST' "$log" > "$AMHERST_OUTPUT/run.txt"
if grep -iE 'Shader error:|^ERROR: Shader|Exception:|AMHERST failed|Unhandled Exception' "$log";then exit 1;fi
grep -q '^AMHERST device .* Metal 1920x1080 offscreen=True' "$log"
case "$mode" in
  views|ground|classroom|bikes|175|street|houses)
    while IFS=, read -r shot rem;do test -s "$AMHERST_OUTPUT/$shot.png";done <"$AMHERST_VIEWS"
    if [[ "$mode" = street ]];then grep -q 'AMHERST Cherry orchard contact passed 69 retained, 7 masked' "$log";fi
    if [[ "$mode" = views ]];then
      [[ "$(grep -c '^AMHERST Exit lens wild-' "$log")" -eq 12 ]]
    fi;;
  walk|film) grep '^AMHERST Wildwood walk passed' "$log";;
  drive) grep '^AMHERST Wildwood 2277 both drives passed' "$log";;
  school) grep 'AMHERST Wildwood views complete' "$log";;
esac
node scripts/check-captures.mjs "$key"
