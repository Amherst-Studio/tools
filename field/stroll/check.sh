#!/bin/bash
# Read the signed native player and fixed evidence from the repository root.
set -euo pipefail
cd "$(dirname "$0")/../../.."
export OPENBLAS_NUM_THREADS=1
p="${AMHERST_PYTHON:-.cache/alignment/tools/bin/python}"
c=scripts/field/stroll
street=.source-versions/streetside-release-01
case "$p" in /*) ;; */*) p="$PWD/$p" ;; esac
app="Amherst Streetside.app"
prefix=stroll-fix
base=output/$prefix
"$p" -IB "$c/check.py" --player "$app"
(cd "$street" && node "$c/build.mjs")
"$p" -IB "$street/$c/stroll_atlas.py" --verify "$street"/Unity/Assets/Resources/DistantStreets.jpg
(cd "$street"
for key in runtime walk extras-runtime;do "$p" -IB "$c/check-$key.py";done
for key in stone extras;do node "$c/check-$key.mjs";done
)
for key in road seam throat inlet loop paving steps detail distance drape wet-paving wet-detail damp-paving damp-detail walk film; do
  log="$base-$key/game.log"
  grep -F "/$app/Contents/Resources/Data/Managed" "$log" >/dev/null
  grep -E '^AMHERST device .* Metal 1920x1080 offscreen=True' "$log"
  if grep -iE 'Shader error:|^ERROR: Shader|Exception:|AMHERST failed|AMHERST FilteredPaint fallback' "$log"; then exit 1; fi
  node "$street"/scripts/check-captures.mjs "$prefix-$key"
done
node "$c/check-street.mjs" --control "$street"
node "$c/check-street.mjs" --regression "$street"
node "$c/check-street.mjs" "$base" "$street"
node "$street/$c/check-motion.mjs" "$base"
# The archived geometry is the working directory. Normalize only the
# relative capture directory in the JSON, retaining the app ID and hashes.
(cd "$street" && node "$c/private-audit.mjs" "../../$base-throat") |
  sed 's|"dir":"[.][.]/[.][.]/output/stroll-fix-throat"|"dir":"output/stroll-fix-throat"|' |
  cmp - "$street/$c/private-streetside.json"
(cd "$street" && "$p" -IB "$c/check-old-leaves.py")
grep -F "/$app/Contents/Resources/Data/Managed" "$base-binder/game.log" >/dev/null
(cd "$street" && "$p" -IB "$c/binder_switch.py" "../../$base-binder")
node "$street"/scripts/field/porch/check-switch.mjs "$base" "$street"
node "$street"/scripts/field/east/check-distance.mjs "$base" "$street"
python3 -IB "$street/$c/encode.py" "$base-walk" --trace-only
python3 -IB "$street/$c/encode.py" "$base-film" --verify "$base-walk" --check-only
for mode in clean warm shots; do
  grep -F "/$app/Contents/Resources/Data/Managed" "$base-$mode/game.log" >/dev/null
  python3 -IB "$street"/scripts/field/porch/report.py "$base-$mode"
done
python3 -IB "$street"/scripts/field/east/drive.py "$base-shots"
echo 'Streetside geometry, signed player, images and replay checks passed'
