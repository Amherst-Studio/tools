#!/bin/bash
# Run the signed player on both routes. Analysis uses the original logged
# comparison players. No Unity rebuilds, player input, saves or network.
set -euo pipefail
cd "$(dirname "$0")/.."
key=${1:-"loop-$(date -u +%Y%m%dT%H%M%SZ)"}
[[ "$key" =~ ^[a-zA-Z0-9_-]+$ ]]
codesign --verify --deep --strict "Amherst Loop.app"
for dir in return-base stream-wildwood;do
  test -f "output/$dir/trip.csv"
done
for mode in neighborhood school;do
  test ! -e "output/$key-$mode"
done
AMHERST_PREVIEW=loop scripts/verify-window.sh "$key-neighborhood" -loopReturn
AMHERST_PREVIEW=loop scripts/verify-window.sh "$key-school" -wildwoodDrive
python3 scripts/check-streaming.py return-base "$key-neighborhood" |tee "output/$key-neighborhood/comparison.txt"
python3 scripts/check-return.py return-base "$key-neighborhood" |tee "output/$key-neighborhood/loop.txt"
python3 scripts/check-streaming.py stream-wildwood "$key-school" |tee "output/$key-school/comparison.txt"
for dir in "$key-neighborhood" "$key-school"; do
  python3 scripts/check-handoffs.py "$dir" |tee "output/$dir/handoffs.txt"
done
