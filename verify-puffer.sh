#!/bin/bash
# Replay both trips with the native HUD and compare with the recorded runs.
# No editor, remote services or changes to saved progress.
set -euo pipefail
cd "$(dirname "$0")/.."
key=${1:-pond-$(date -u +%Y%m%dT%H%M%SZ)}
[[ "$key" =~ ^[a-zA-Z0-9_-]+$ ]]
short="$key-approach"
[[ ! -e "output/$key" && ! -e "output/$short" ]]
for prior in park-before loop-pond;do
  test -r "output/$prior/trip.csv"
done
export AMHERST_PREVIEW=puffer
scripts/verify-window.sh "$short" -parkAtPond
scripts/verify-window.sh "$key" -windowRide
python3 scripts/check-pond-trip.py park-before "$short" loop-pond "$key" |tee "output/$key/sections.txt"
python3 scripts/check-streaming.py loop-pond "$key" |tee "output/$key/comparison.txt"
python3 scripts/check-handoffs.py "$key" |tee "output/$key/handoffs.txt"
node scripts/pond-chart.mjs loop-pond "$key"
