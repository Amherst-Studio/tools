#!/bin/bash
# Uninterrupted normal-speed ride in a native macOS window. The test player
# does not activate itself, read saves, handle controls or change volume.
set -euo pipefail
cd "$(dirname "$0")/.."
key="${1:-window-$(date -u +%Y%m%dT%H%M%SZ)}"
[[ "$key" =~ ^[a-zA-Z0-9_-]+$ ]] || exit 1
mode=${2:--windowRide}
[[ "$mode" = -mainDrive || "$mode" = -jonesDrive || "$mode" = -southeastDrive || "$mode" = -parkAtPond || "$mode" = -manualRide || "$mode" = -loopReturn || "$mode" = -windowRide || "$mode" = -bankDrive || "$mode" = -trackDrive || "$mode" = -middleDrive || "$mode" = -pleasantDrive || "$mode" = -garageDrive || "$mode" = -bridgeDrive || "$mode" = -rotaryDrive || "$mode" = -marketDrive || "$mode" = -henryDrive || "$mode" = -pineDrive || "$mode" = -stateDrive || "$mode" = -chestnutDrive || "$mode" = -highDrive || "$mode" = -wildwoodDrive || "$mode" = -hadleyDrive || "$mode" = -collegeDrive || "$mode" = -branchDrive || "$mode" = -booksDrive || "$mode" = -hallDrive || "$mode" = -millDrive || "$mode" = -crestDrive || "$mode" = -quadDrive || "$mode" = -springDrive || "$mode" = -apronDrive ]] || exit 1
capture=()
if [[ "${3:-}" = -captureAtStart ]];then capture=(-captureAtStart);fi
if [[ "${3:-}" = -delayTerrain ]];then capture=(-delayTerrain);fi
if [[ "${3:-}" = -timingOverlay ]];then capture=(-timingOverlay);fi
if [[ "${3:-}" = -pacedRide ]];then capture=(-pacedRide -checkPaint);fi
mkdir -p .cache
mkdir "output/$key"
player=Amherst.app
case "${AMHERST_PREVIEW:-}" in
 grove) player="Amherst Grove.app";capture+=(-pacedRide -checkPaint);;
 drive-court) player="Amherst Court Drive.app";capture+=(-pacedRide -checkPaint);;
 east) player="Amherst East Court.app";capture+=(-pacedRide -checkPaint);;
 court) player="Amherst Courtyard.app";capture+=(-pacedRide -checkPaint);;
 park) player="Amherst Village Park.app";capture+=(-pacedRide -checkPaint);;
 homeward) player="Amherst Homeward.app";capture+=(-pacedRide -checkPaint);;
 pavement) player="Amherst Pavement.app";capture+=(-pacedRide -checkPaint);;
 daybreak) player="Amherst Daybreak.app";capture+=(-pacedRide -checkPaint);;
 afterhours) player="Amherst Afterhours.app";capture+=(-pacedRide -checkPaint);;
 cedar) player="Amherst Cedar.app";capture+=(-pacedRide -checkPaint);;
 main) player="Amherst Main Street.app";capture+=(-pacedRide -checkPaint);;
 arcade) player="Amherst Arcade.app";capture+=(-pacedRide -checkPaint);;
 belfry) player="Amherst Belfry.app";capture+=(-pacedRide -checkPaint);;
 crossroads) player="Amherst Crossroads.app";;
 amity) player="Amherst Amity Street.app";;
 rooflines) player="Amherst Rooflines.app";;
 wayside) player="Amherst Wayside.app";;
 sidewalks) player="Amherst Sidewalks.app";;
 branch) player="Amherst Branch.app";;
 bridges) player="Amherst Bridges.app";;
 school) player="Amherst School Walk.app";;
 drive) player="Amherst Drive.app";;
 loop) player="Amherst Loop.app";;
 puffer) player="Amherst Puffer.app";;
 valley) player="Amherst Valley.app";;
esac
codesign --verify --deep --strict "$player"
log="$PWD/.cache/$key.log"
open -g -n -W --env "AMHERST_DRIVER_LINE=$PWD/scripts/pavement/driver-line.csv" --env "AMHERST_OUTPUT=$PWD/output/$key" "$PWD/$player" --args \
  -amherstTest "$mode" ${capture[@]+"${capture[@]}"} -screen-fullscreen 0 -screen-width 1920 -screen-height 1080 -force-metal -logFile "$log"
grep '^AMHERST' "$log" | tee "output/$key/run.txt"
if grep -Eq '^ERROR: Shader|Exception:|AMHERST failed' "$log";then exit 1;fi
grep -q '^AMHERST window departure 1920x1080 HUD=True' "$log"
grep -q '^AMHERST window ride passed 1920x1080' "$log"
if [[ "${3:-}" = -delayTerrain ]];then grep -q '^AMHERST delayed 8 updates with 49 live tiles' "$log";fi
node scripts/check-captures.mjs "$key"
python3 scripts/drive-report.py "$key" | tee "output/$key/timings.txt"
