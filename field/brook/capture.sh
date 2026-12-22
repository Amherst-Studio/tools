#!/bin/bash
# Exclusive native runs. Open behind the active app and leave user saves alone.
set -euo pipefail
cd "$(dirname "$0")/../../.."
app=${1:?Player suffix}
key=${2:?Unique output name}
mode=${3:?Run type}
[[ "$app" =~ ^Linden[A-Za-z0-9]*$ && "$key" =~ ^[a-z0-9-]+$ ]]
bundle="$PWD/Amherst $app.app"
[[ ! -L "$bundle" ]]
codesign --verify --deep --strict "$bundle"
if ps -Ao pcpu,comm | awk '/\/Contents\/MacOS\/Amherst$/ && $1+0>5 {busy=1} END{exit !busy}';then
  echo 'A player is active. Finish that run first.' >&2; exit 2
fi
out="$PWD/output/$key"
log="$out/game.log"
opts=(--env "AMHERST_OUTPUT=$out")
args=(-amherstTest -force-metal -screen-fullscreen 0 -logFile "$log")
if [[ "$mode" = pond ]];then
 args+=(-screen-width 1920 -screen-height 1080 -pondSkipTour)
else
 args+=(-offscreenTour -timingProbe -screen-width 320 -screen-height 180)
fi
# A fresh app may wait on a Documents-folder read when a QA list is
# opened by path. Stage that list alone in this login's temp directory.
copy_list() {
  local work target
  work=$(mktemp -d "${TMPDIR:-/tmp}/brook-cameras.XXXXXXXX")
  target="$work/$(basename "$1")"
  cp -n "$1" "$target"
  cmp "$1" "$target"
  printf '%s' "$target"
}
marker=
case "$mode" in
  school|damp|homes|middle|mist)
    views="$PWD/scripts/field/brook/brook-school-views.csv"
    if [[ "$mode" = homes ]];then views="$PWD/scripts/field/hawthorn/homes.csv";fi
    if [[ "$mode" = middle || "$mode" = mist ]];then views="$PWD/scripts/field/brook/middle-views.csv";fi
    views=$(copy_list "$views")
    opts+=(--env "AMHERST_VIEWS=$views")
    args+=(-gableTour)
    if [[ "$mode" = damp || "$mode" = mist ]];then args+=(-strollDamp); marker="AMHERST Stroll damp active"; fi;;
  cast) args+=(-castCheck); marker="AMHERST cast passed";;
  pond) marker="AMHERST both skips passed";;
  traffic) args+=(-lindenTraffic); marker="AMHERST Pine Street traffic passed";;
  stairs) args+=(-hawthornWalk); marker="AMHERST Hawthorn walk passed";;
  clean|warm|detail|crawl)
    args+=(-eastDrive -wheelReplay -checkPaint -driveClock -clockClean)
    if [[ "$mode" = warm ]];then args+=(-clockWarm);fi
    if [[ "$mode" = detail || "$mode" = crawl ]];then args+=(-wheelDetails);fi
    if [[ "$mode" = crawl ]];then args+=(-wheelCrawl);fi
    marker="AMHERST wheel replay passed";;
  cherry) opts+=(--env "AMHERST_DRIVER_LINE=$(copy_list "$PWD/scripts/pavement/driver-line.csv")")
    args+=(-wheelReplay -checkPaint); marker="AMHERST wheel replay passed";;
  ramp) args+=(-rampDrive -raisedTable); marker="AMHERST Wildwood ramp drive passed";;
  strong) args+=(-strongDrive); marker="AMHERST Strong drive passed";;
  *) exit 2;;
esac
mkdir "$out"
open -g -n -W "${opts[@]}" "$bundle" --args "${args[@]}" >"$out/terminal.log" 2>&1
grep '^AMHERST' "$log" >"$out/run.txt"
grep -F "/Amherst $app.app/Contents/" "$log" >/dev/null
if grep -Ei 'Shader error:|^ERROR: Shader|Exception:|AMHERST failed|AMHERST FilteredPaint fallback' "$log";then exit 1;fi
grep -F "Metal 1920x1080" "$log"
if [[ -n "$marker" ]];then grep -F "$marker" "$log";fi
case "$mode" in
  detail|crawl) test -s "$out/wheels.csv";grep 'AMHERST keyboard' "$log";;
  clean|warm) test -s "$out/clock.csv";grep 'AMHERST keyboard' "$log";;
  *) node scripts/check-captures.mjs "$key";;
esac
if [[ "$mode" = cast ]];then node scripts/check-cast.mjs "$key";fi
if [[ -n "${views:-}" ]];then while IFS=, read -r shot fields;do test -s "$out/$shot.png";done <"$views";fi
