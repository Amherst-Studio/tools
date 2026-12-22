#!/bin/bash
# Offline tests. The route and HUD tests have a separate serialized runner.
set -euo pipefail
cd "$(dirname "$0")/.."
case "${AMHERST_PREVIEW:-pavement}" in
 pavement) app='Amherst Pavement.app'; report=output/pavement-report; properties=pavement;;
 grove) app='Amherst Grove.app'; report=output/grove-report; properties=homeward;;
 drive-court) app='Amherst Court Drive.app'; report=output/drive-report; properties=homeward;;
 east) app='Amherst East Court.app'; report=output/east-report; properties=homeward;;
 court) app='Amherst Courtyard.app'; report=output/court-report; properties=homeward;;
 park) app='Amherst Village Park.app'; report=output/park-report; properties=homeward;;
 homeward) app='Amherst Homeward.app'; report=output/homeward-report; properties=homeward;;
 *) echo "Unknown player" >&2; exit 1;;
esac
mkdir -p "$report"
codesign --verify --deep --strict "$app"
cmp Unity/Assets/StreamingAssets/CastNotices.txt "$app/Contents/Resources/Data/StreamingAssets/CastNotices.txt"
for item in grading overpasses girders routes world index kit surface walks paint;do
    cmp "Unity/Assets/StreamingAssets/Amherst/$item.bin" "$app/Contents/Resources/Data/StreamingAssets/Amherst/$item.bin"
done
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
node scripts/pavement/check-neighbors.mjs --report > "$report/neighbors.json"
node "scripts/$properties/property-check.mjs" --report "$report/properties.json"
node scripts/pavement/check-verges.mjs | tee "$report/verges.log" | sed -n '/^{/,$p' > "$report/verges.json"
node -e "require('node:assert/strict').equal(require('./$report/verges.json').grates,68)"
node scripts/pavement/orchard-check.mjs | tee "$report/orchard.log"
node scripts/pavement/grade-check.mjs | tee "$report/grade.log"
node scripts/pavement/drive-check.mjs --report "$report/drive.json"
node scripts/check-cherry-throat.mjs "$app/Contents/Resources/Data/StreamingAssets/Amherst" | tee "$report/south.log"
