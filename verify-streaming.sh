#!/bin/bash
# Two complete native trips. Keep the runs sequential and include the first
# frames. Test mode uses no player inputs and never writes the shared save.
set -euo pipefail
cd "$(dirname "$0")/.."
key=${1:-"compare-$(date -u +%Y%m%dT%H%M%SZ)"}
[[ "$key" =~ ^[a-zA-Z0-9_-]+$ ]] || exit 1
for app in 'Amherst School Walk.app' 'Amherst Drive.app';do
    codesign --verify --deep --strict "$app"
done
AMHERST_PREVIEW=school scripts/verify-window.sh "$key-before" -wildwoodDrive
AMHERST_PREVIEW=drive scripts/verify-window.sh "$key-after" -wildwoodDrive
python3 scripts/check-streaming.py "$key-before" "$key-after" | tee "output/$key-after/comparison.txt"
