#!/bin/bash
# Repeatable image and map QA with the signed player. Taking pictures
# stalls the renderer. Use verify-window.sh separately for frame times.
set -euo pipefail
cd "$(dirname "$0")/.."
key="${1:-north-$(date -u +%Y%m%dT%H%M%SZ)}"
[[ "$key" =~ ^[a-zA-Z0-9_-]+$ ]] || exit 1
for suffix in '' -state -west -pond;do
  if [[ -e "output/$key$suffix" ]];then echo "Choose an unused output name"; exit 1;fi
done
mkdir -p .cache/pine output
codesign --verify --deep --strict Amherst.app
capture_trip(){
  local name="$key$1" mode="$2"
  local log="$PWD/.cache/pine/$name.log"
  mkdir "output/$name"
  AMHERST_OUTPUT="$PWD/output/$name" Amherst.app/Contents/MacOS/Amherst \
    -amherstTest -offscreenTour -timingProbe "$mode" -force-metal \
    -screen-fullscreen 0 -screen-width 320 -screen-height 180 -logFile "$log"
  grep '^AMHERST' "$log" >"output/$name/run.txt"
  if grep -Eiq 'error: shader|Exception:|AMHERST failed|Unhandled' "$log";then exit 1;fi
  grep -q '1920x1080 offscreen=True' "$log"
  node scripts/check-captures.mjs "$name"
}
capture_trip '' -pineTour
grep -q 'AMHERST Pine tour complete' "output/$key/run.txt"
capture_trip -state -verify-state
capture_trip -west -verify-pine
capture_trip -pond -verify-pond
node scripts/pine-drive.mjs --prefix="$key"
