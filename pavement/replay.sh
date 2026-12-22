#!/bin/bash
# Fixed timestep, regular steering/accelerator/brake inputs. No speed benchmark.
set -euo pipefail
cd "$(dirname "$0")/../.."
app=${1:-"Amherst Pavement.app"}
key=${2:-"replay-$(date -u +%Y%m%dT%H%M%SZ)"}
[[ "$key" =~ ^[a-z0-9-]+$ ]]
codesign --verify --strict --deep "$app"
export AMHERST_OUTPUT="$PWD/output/$key" AMHERST_DRIVER_LINE="$PWD/scripts/pavement/driver-line.csv"
mkdir "$AMHERST_OUTPUT"
log="$AMHERST_OUTPUT/game.log"
"$app/Contents/MacOS/Amherst" -amherstTest -wheelReplay -offscreenTour -timingProbe -checkPaint -force-metal \
    -screen-fullscreen 0 -screen-width 320 -screen-height 180 -logFile "$log" >"$AMHERST_OUTPUT/terminal.log" 2>&1
grep '^AMHERST' "$log" >"$AMHERST_OUTPUT/run.txt"
if grep -Ei '^ERROR: Shader|Shader error:|Exception:|AMHERST failed|Unhandled Exception' "$log";then exit 1;fi
grep 'AMHERST keyboard' "$log"
grep 'AMHERST wheel replay passed' "$log"
[[ -s "$AMHERST_OUTPUT/replay.csv" && -s "$AMHERST_OUTPUT/controls.csv" ]]
node scripts/check-captures.mjs "$key"
