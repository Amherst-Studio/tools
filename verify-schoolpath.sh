#!/bin/bash
# Exercise the shipped locomotion and collision code without loading a save.
set -euo pipefail
cd "$(dirname "$0")/.."
player=${1:-"Amherst School Walk.app"}
prefix=${2:-"walk-$(date -u +%Y%m%dT%H%M%SZ)"}
[[ "$prefix" =~ ^[a-zA-Z0-9_-]+$ ]] || exit 1
codesign --verify --deep --strict "$player"
node scripts/schoolpath-probes.mjs
export AMHERST_WALK_TEST="$PWD/output/farmroad-study/walk.csv"
walk() {
  local key="$prefix-$1"
  shift
  mkdir "output/$key"
  export AMHERST_OUTPUT="$PWD/output/$key"
  local log="$AMHERST_OUTPUT/game.log"
  "$player/Contents/MacOS/Amherst" -amherstTest -offscreenTour -timingProbe \
   -schoolPath "$@" -force-metal -screen-fullscreen 0 -screen-width 320 -screen-height 180 \
   -logFile "$log" >"$AMHERST_OUTPUT/terminal.log" 2>&1
  grep '^AMHERST' "$log" >"$AMHERST_OUTPUT/run.txt"
  grep '^AMHERST school path passed' "$log"
  if grep -Eiq 'error: shader|shader error:|Exception:|AMHERST failed|Unhandled' "$log";then exit 1;fi
  for i in 5 19 37 50 62 79;do test -s "$AMHERST_OUTPUT/section-$i.png";done
  node scripts/check-captures.mjs "$key"
}
walk outbound
walk home -returnWalk
