#!/bin/bash
# Exercise normal throttle, steering and wheel simulation both ways. Fixed step only.
set -euo pipefail
cd "$(dirname "$0")/../.."
app=${1:?pass a local app bundle}
prefix=${2:?pass a new run name}
[[ "$prefix" =~ ^[a-z0-9-]+$ ]]
codesign --verify --deep --strict "$app"
for way in North South;do
  if [[ "$way" == North ]];then tag=north;else tag=south;fi
  key="$prefix-$tag"
  export AMHERST_OUTPUT="$PWD/output/$key"
  mkdir "$AMHERST_OUTPUT"
  log="$AMHERST_OUTPUT/game.log"
  "$app/Contents/MacOS/Amherst" -amherstTest -wheelReplay "-park$way" -offscreenTour -timingProbe -checkPaint -force-metal \
    -screen-fullscreen 0 -screen-width 320 -screen-height 180 -logFile "$log" >"$AMHERST_OUTPUT/terminal.log" 2>&1
  grep '^AMHERST' "$log" >"$AMHERST_OUTPUT/run.txt"
  if grep -Ei '^ERROR: Shader|Shader error:|Exception:|AMHERST failed|Unhandled Exception' "$log";then exit 1;fi
  grep 'AMHERST keyboard' "$log"
  grep "AMHERST Village Park $tag 1442" "$log"
  grep "AMHERST Village Park drive passed $tag" "$log"
  if [[ "$way" == North ]];then
    for line in "foot checks passed" "route east" "route west" "found on map";do
      grep "AMHERST Village Park $line" "$log"
    done
  fi
  grep 'AMHERST wheel replay passed' "$log"
  [[ -s "$AMHERST_OUTPUT/replay.csv" && -s "$AMHERST_OUTPUT/controls.csv" ]]
  node scripts/check-captures.mjs "$key"
done
