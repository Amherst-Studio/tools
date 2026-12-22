#!/bin/bash
# Run one isolated native verification pass per process. Never reuse a
# folder containing screenshots from a prior attempt.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
cd "$here/../.."
app=${1:?Pass a signed .app path}
key=${2:?Pass a fresh output name}
mode=${3:-film}
[[ "$key" =~ ^[A-Za-z0-9_-]+$ && "$app" = *.app ]]
[[ "$app" = /* ]] || app="$PWD/$app"
codesign --verify --deep --strict "$app"
name=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleExecutable' "$app/Contents/Info.plist")
exe="$app/Contents/MacOS/$name"
[[ -x "$exe" ]]
args=(-amherstTest -offscreenTour -timingProbe -force-metal -screen-fullscreen 0 -screen-width 320 -screen-height 180)
export AMHERST_OUTPUT="$PWD/output/$key"
case "$mode" in
 film) args+=(-groveFilm);;
 main) export AMHERST_VIEWS="$PWD/scripts/exit-court/3515.csv";args+=(-gableTour);;
 spur) export AMHERST_VIEWS="$here/grove-spur.csv";args+=(-gableTour);;
 *) printf 'Expected film, main, or spur\n' >&2;exit 2;;
esac
mkdir "$AMHERST_OUTPUT"
log="$AMHERST_OUTPUT/game.log"
"$exe" "${args[@]}" -logFile "$log" >"$AMHERST_OUTPUT/terminal.log" 2>&1
if grep -iE 'Shader error:|^ERROR: Shader|Exception:|AMHERST failed|Unhandled Exception' "$log";then exit 1;fi
grep -q '^AMHERST device .* Metal 1920x1080 offscreen=True' "$log"
grep '^AMHERST' "$log" >"$AMHERST_OUTPUT/run.txt"
grep '^AMHERST Court 3515' "$log"
if [[ "$mode" == film ]];then
 grep -q '^AMHERST Court 3515 film passed ' "$log"
 test -s "$AMHERST_OUTPUT/arrival.png"
 node "$here/check-film.mjs" "$AMHERST_OUTPUT" |tee "$AMHERST_OUTPUT/flight.json"
else
 while IFS=, read -r shot remaining;do test -s "$AMHERST_OUTPUT/$shot.png";done <"$AMHERST_VIEWS"
 if [[ "$mode" == main ]];then
   grep -q '^AMHERST Court 3515 contacts passed .*entrances=9 guards=36 .*boundary=1/1' "$log"
   grep -q '^AMHERST Court 3515 exit-near cells=3 live=True distanceEligible=0 shared=0' "$log"
   grep -q '^AMHERST Court 3515 exit-far cells=4 live=False distanceEligible=1 shared=0' "$log"
   grep -q '^AMHERST Court 3515 exit-return cells=3 live=True distanceEligible=0 shared=0' "$log"
 else
   for mode in near return;do
     grep -q "^AMHERST Court 3515 spur-$mode cells=4 live=False distanceEligible=1 shared=0 approachLive=True" "$log"
   done
   grep -q '^AMHERST Court 3515 spur-far cells=5 live=False distanceEligible=2 shared=0 approachLive=False' "$log"
 fi
fi
