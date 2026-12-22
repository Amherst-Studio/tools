#!/bin/bash
# One signed Mac player per run, test mode keeps the shared save out of scope.
set -euo pipefail
cd "$(dirname "$0")/../../.."
app=${1:?Supply a signed player}
key=${2:?Use a fresh output name}
mode=${3:?Choose views, walk, film or drive}
[[ "$key" =~ ^[a-z0-9-]+$ && "$app" = *.app ]]
[[ "$app" = /* ]] || app="$PWD/$app"
codesign --verify --deep --strict "$app"
name=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleExecutable' "$app/Contents/Info.plist")
exe="$app/Contents/MacOS/$name"
export AMHERST_OUTPUT="$PWD/output/$key"
args=(-amherstTest -offscreenTour -timingProbe -force-metal -screen-fullscreen 0 -screen-width 320 -screen-height 180)
case "$mode" in
  views|supplement)
    export AMHERST_VIEWS="$AMHERST_OUTPUT/matched/$mode.csv"
    args+=(-gableTour);;
  walk) args+=(-rampWalk);;
  film) args+=(-rampWalk -rampFilm);;
  drive) args+=(-rampDrive -raisedTable);;
  *) exit 2;;
esac
mkdir "$AMHERST_OUTPUT"
log="$AMHERST_OUTPUT/game.log"
if [[ "$mode" == views || "$mode" == supplement ]];then
  node scripts/field/crossing/match.mjs "$app" "$AMHERST_OUTPUT/matched" >"$AMHERST_OUTPUT/cameras.json"
fi
"$exe" "${args[@]}" -logFile "$log" >"$AMHERST_OUTPUT/terminal.log" 2>&1
grep '^AMHERST' "$log" >"$AMHERST_OUTPUT/run.txt"
if grep -iE 'Shader error:|^ERROR: Shader|Exception:|AMHERST failed|Unhandled Exception|AMHERST FilteredPaint fallback' "$log";then exit 1;fi
grep -q '^AMHERST device .* Metal 1920x1080 offscreen=True' "$log"
case "$mode" in
  views|supplement) while IFS=, read -r shot fields;do test -s "$AMHERST_OUTPUT/$shot.png";done <"$AMHERST_VIEWS";;
  walk|film) grep '^AMHERST Wildwood ramp passed' "$log";;
  drive) grep '^AMHERST Wildwood ramp drive passed' "$log";;
esac
node scripts/check-captures.mjs "$key"
