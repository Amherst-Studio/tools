#!/bin/bash
# Offline tests. The route and HUD tests have a separate serialized runner.
set -euo pipefail
cd "$(dirname "$0")/.."
app='Amherst Daybreak.app'
report=output/daybreak-study
mkdir -p "$report"
codesign --verify --deep --strict "$app"
cmp Unity/Assets/StreamingAssets/CastNotices.txt "$app/Contents/Resources/Data/StreamingAssets/CastNotices.txt"
p="${AMHERST_PYTHON:-.cache/alignment/tools/bin/python}"
export PYTHONPATH="$PWD/scripts" AMHERST_LOT_REPORT="$report"
"$p" -B scripts/daybreak/verify_packed.py
"$p" -B scripts/daybreak/verify_daybreak.py "$app"
"$p" -B scripts/daybreak/school.py | tee "$report/school.log"
"$p" -B scripts/check-maple.py "$app"
"$p" -B scripts/check-valley-lots.py "$app"
node scripts/daybreak/width.mjs
node scripts/motor-check.mjs
node scripts/check-curbside.mjs
