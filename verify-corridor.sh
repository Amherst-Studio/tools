#!/bin/bash
# Render the normal HDRP camera to a full size texture, without HUD or
# display sync. For native window data use verify-window.sh instead.
set -euo pipefail
cd "$(dirname "$0")/.."
key="${1:-corridor-$(date -u +%Y%m%dT%H%M%SZ)}"
mode="${2:-pine}"
[[ "$key" =~ ^[a-zA-Z0-9_-]+$ ]] || exit 1
case "$mode" in
  pine|pond|state|henry|market|rotary|pleasant|garage|bridge|rocky|tunnel) args=(-continuous "-verify-$mode");;
  rail|gable|cushman|village|triangle|roadbed|bridgeviews|pleasantviews|frontageviews|loopfrontviews|reservoirviews|apronviews|bayviews|quadviews|schoolpathviews) args=(-gableTour);export AMHERST_VIEWS="$PWD/scripts/${mode%views}-views.csv";;
  *) exit 1;;
esac
mkdir -p .cache/gables output
mkdir "output/$key"
player=Amherst.app
case "${AMHERST_PREVIEW:-}" in
 bridges) player="Amherst Bridges.app";;
 school) player="Amherst School Walk.app";;
 drive) player="Amherst Drive.app";;
esac
codesign --verify --deep --strict "$player"
log="$PWD/.cache/gables/$key.log"
AMHERST_OUTPUT="$PWD/output/$key" "$player/Contents/MacOS/Amherst" \
  -amherstTest -offscreenTour -timingProbe "${args[@]}" -force-metal \
  -screen-fullscreen 0 -screen-width 320 -screen-height 180 -logFile "$log" >"$log.terminal" 2>&1
grep '^AMHERST' "$log" >"output/$key/run.txt"
if grep -Eiq 'error: shader|Exception:|AMHERST failed|Unhandled' "$log";then exit 1;fi
grep -q '1920x1080 offscreen=True' "output/$key/run.txt"
node scripts/check-captures.mjs "$key"
if [[ -n "${AMHERST_VIEWS:-}" && "$mode" =~ ^(rail|gable|cushman|village|triangle|roadbed|bridgeviews|pleasantviews|frontageviews|loopfrontviews|reservoirviews|apronviews|bayviews|quadviews|schoolpathviews)$ ]]; then
  while IFS=, read -r name rest;do test -s "output/$key/$name.png"; done <"$AMHERST_VIEWS"
else
  grep -q "offscreen $mode drive passed" "output/$key/run.txt"
  python3 scripts/drive-report.py "$key" | tee "output/$key/timings.txt"
fi
