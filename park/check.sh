#!/bin/bash
# The packed surfaces and roads are authoritative for these tests.
# Scope comparisons need the frozen Homeward pack. No Unity instance runs.
set -euo pipefail
cd "$(dirname "$0")/../.."
report=${1:-"output/park-check-$(date -u +%Y%m%dT%H%M%SZ)"}
[[ "$report" =~ ^output/park-[a-zA-Z0-9_-]+$ && ! -L "$report" ]]
mkdir "$report"
for test in check-park-asphalt park/check-paint park/check-stalls park/landing-check park/repair-check check-pavement-edges; do
  dst="$report/${test##*/}.log"
  if [[ "$test" == park/repair-check ]];then
    node "scripts/$test.mjs" --live | tee "$dst"
  else
    node "scripts/$test.mjs" | tee "$dst"
  fi
done
p="${AMHERST_PYTHON:-.cache/alignment/tools/bin/python}"
for test in check-village check-walk;do
  "$p" -B "scripts/park/$test.py" --report "$report/$test.json"
done
# Check each release in sequence. Each verifier receives its precise predecessor.
"$p" -B scripts/park/check-scope.py --after .source-versions/village-park-release-01/Unity/Assets --report "$report/check-scope.json"
"$p" -B scripts/court/check-world.py --after .source-versions/courtyard-release-01/Unity/Assets --report "$report/check-court.json"
"$p" -B scripts/court/check-stand.py | tee "$report/check-stand.log"
node scripts/court/far-check.mjs --live | tee "$report/check-roof.log"
node scripts/court/probe.mjs | tee "$report/check-contact.log"
east=.source-versions/east-court-release-01/Unity/Assets
"$p" -B scripts/next-court/check-east.py --after "$east" --report "$report/check-east.json"
"$p" -B scripts/next-court/parking-check.py | tee "$report/parking.json"
"$p" -B scripts/next-court/check-3528-stand.py --after "$east" | tee "$report/east-stand.log"
"$p" -B scripts/next-court/check-3528-grass.py | tee "$report/east-grass.log"
drive=.source-versions/court-drive-release-01/Unity/Assets
"$p" -B scripts/next-court/check-exit-pack.py --after "$drive" | tee "$report/check-exit.log"
# Grove is the endpoint of the unchanged routes and the first verge overlay.
# Retain the live terrain comparison and verify all further margin deltas below.
grove=.source-versions/grove-release-01/Unity/Assets
"$p" -B scripts/next-court/check-mask.py --grove --after "$grove" | tee "$report/check-mask.log"
"$p" -B scripts/next-court/check-cap.py --live | tee "$report/check-cap.log"
node scripts/next-court/far-check.mjs --live --grove | tee "$report/east-roof.json"
node scripts/exit-court/check-lawn.mjs --after "$grove" | tee "$report/grove-lawn.log"
"$p" -B scripts/exit-court/check-grove-grass.py | tee "$report/grove-grass.log"
node scripts/exit-court/far-check.mjs | tee "$report/grove-roof.json"
"$p" -B scripts/exit-court/check-3515-stand.py | tee "$report/grove-stand.log"
node scripts/next-court/check-cars.mjs | tee "$report/east-cars.log"
node scripts/next-court/check-1703.mjs | tee "$report/check-1703.log"
for part in check check-site check-facade;do
  node "scripts/exit-court/3515/$part.mjs" | tee "$report/grove-$part.log"
done
"$p" -B scripts/exit-court/3515/check-returns.py scripts/exit-court/3515/roof.mjs --extension | tee "$report/grove-returns.log"
"$p" -B scripts/exit-court/check-grove-pack.py --after "$grove" | tee "$report/check-grove.json"
# Verify the completed Wildwood > Schoolyard step, then all later differences
# through the current packed world, including the three revised road stations.
"$p" -B scripts/check-wildwood-ground.py --assets .source-versions/schoolyard-release-01/Unity/Assets | tee "$report/check-wildwood-ground.json"
"$p" -IB scripts/field/crossing/check.py --westgate | tee "$report/check-crossing.json"
"$p" -IB scripts/field/strong/check.py --strong | tee "$report/check-strong.json"
"$p" -IB scripts/field/whitney/check.py --whitney | tee "$report/check-whitney.json"
"$p" -IB scripts/field/junction/check.py | tee "$report/check-junction.json"
"$p" -IB scripts/field/junction/check.py --lookout | tee "$report/check-lookout.json"
"$p" -IB scripts/field/hearth/check.py | tee "$report/check-hearth.json"
"$p" -IB scripts/field/ridge/check.py | tee "$report/check-ridge.json"
"$p" -IB scripts/field/east/check.py | tee "$report/check-eastbank.json"
"$p" -IB scripts/field/porch/check.py | tee "$report/check-porchlight.json"
"$p" -IB scripts/field/stroll/check.py | tee "$report/check-stroll.json"
"$p" -IB scripts/field/bend/check.py | tee "$report/check-bend.json"
"$p" -IB scripts/field/gables/check.py | tee "$report/check-gables.json"
if [[ -n "${PARK_PLAYER:-}" ]];then
  codesign --verify --strict --deep "$PARK_PLAYER"
  root="$PARK_PLAYER/Contents/Resources/Data/StreamingAssets/Amherst"
  for part in world index kit grading overpasses girders walks paint routes surface;do
    cmp "Unity/Assets/StreamingAssets/Amherst/$part.bin" "$root/$part.bin"
  done
  node scripts/check-park-asphalt.mjs "$root" | tee "$report/installed-asphalt.json"
fi
echo "Checked Village Park. Reports in $report"
