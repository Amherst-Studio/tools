#!/bin/bash
# Optional native control run. Avoid taking foreground from a busy user.
set -euo pipefail
cd "$(dirname "$0")/../../.."
key=${1:?New result folder under output/}
[[ "$key" =~ ^[a-z0-9-]+$ ]]
out="$PWD/output/$key"
app="$PWD/Amherst LindenBrookside.app"
log="$out/game.log"
if ioreg -n Root -d1|grep -F '"CGSSessionScreenIsLocked"=Yes' >/dev/null;then exit 2;fi
if ps -Ao pcpu,comm | awk '/\/Contents\/MacOS\/Amherst$/ && $1+0>5 {busy=1} END{exit !busy}';then exit 3;fi
codesign --verify --deep --strict "$app"
mkdir "$out"
open -g -n -W --env "AMHERST_OUTPUT=$out" "$app" --args -amherstTest -eastDrive -checkPaint -force-metal -screen-fullscreen 0 -logFile "$log" -manualRide -pacedRide -screen-width 1920 -screen-height 1080 >"$out/terminal.log" 2>&1
grep '^AMHERST' "$log" >"$out/run.txt"
grep -F "Amherst LindenBrookside.app/Contents/" "$log" >/dev/null
python3 -IB scripts/field/east/drive.py "$out"
