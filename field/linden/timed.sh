#!/bin/bash
# Deterministic wheel replay. The input controller responds to each new pose.
# Its trace is expected to differ after steering changes. Keep the historical
# byte-identical test for the old builds, use timing.py for this release.
set -euo pipefail
cd "$(dirname "$0")/../../.."
app="$PWD/Amherst LindenPond.app"
key=${1:?Supply a fresh name}
mode=${2:?Use clean or warm}
[[ "$key" =~ ^[a-z0-9-]+$ && "$mode" =~ ^(clean|warm)$ ]]
if ps -Ao pcpu,comm | awk '/\/Contents\/MacOS\/Amherst$/ && $1+0>=4 {busy=1} END{exit !busy}';then
 echo 'Another Amherst player is active. Leaving it alone.' >&2;exit 2
fi
codesign --verify --deep --strict "$app"
out="$PWD/output/$key"
mkdir "$out"
args=(-amherstTest -eastDrive -wheelReplay -checkPaint -offscreenTour -timingProbe -force-metal -screen-fullscreen 0 -screen-width 320 -screen-height 180 -driveClock -clockClean -logFile "$out/game.log")
if [[ "$mode" = warm ]]; then args+=(-clockWarm);fi
open -g -n -W --env "AMHERST_OUTPUT=$out" "$app" --args "${args[@]}" >"$out/terminal.log" 2>&1
grep '^AMHERST' "$out/game.log" >"$out/run.txt"
grep -F 'AMHERST wheel replay passed' "$out/run.txt"
python3 -IB scripts/field/linden/steering.py output/hawthorn-release-"$mode" "$out"
