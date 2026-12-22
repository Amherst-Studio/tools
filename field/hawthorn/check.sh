#!/bin/bash
# Offline, read-only release audit. No tests, captures or PNGs are regenerated.
set -euo pipefail
cd "$(dirname "$0")/../../.."
export OPENBLAS_NUM_THREADS=1
p="${AMHERST_PYTHON:-.cache/alignment/tools/bin/python}"
c=scripts/field/hawthorn
R=.source-versions/hawthorn-native-01/Unity/Assets/Resources
app="Amherst Hawthorn.app"
base=output/hawthorn-release
"$p" -IB "$c/check.py" --control --player "Amherst Gables.app"
"$p" -IB "$c/check.py" --restored --player "$app"
for key in homes stairs front deck clean warm shots; do
  log="$base-$key/game.log"
  grep -F "/$app/Contents/Resources/Data/Managed" "$log" > /dev/null
  grep -qE '^AMHERST device .* Metal 1920x1080 offscreen=True' "$log"
  if grep -iE 'Shader error:|^ERROR: Shader|Exception:|AMHERST failed|AMHERST FilteredPaint fallback' "$log";then exit 1;fi
  case "$key" in
    clean|warm|shots) python3 -IB scripts/field/porch/report.py "$base-$key";;
    *) node scripts/check-captures.mjs "hawthorn-release-$key";;
  esac
done
node scripts/check-captures.mjs hawthorn-before-homes
node "$c/check-homes.mjs" --packet "$R/Cherry.bytes" --fronts "$R/BendFronts.bytes" --control
node "$c/check-homes.mjs" --packet "$R/Cherry.bytes" --fronts "$R/BendFronts.bytes"
node "$c/check-cap.mjs"
node "$c/garden/check-grade.mjs" "$R"
python3 -IB "$c/walk/verify.py" "$base-stairs"
node "$c/garden/check-garden.mjs" --control
# Run all quality checks even when a prior one fails. Keep failure visible.
fail=0
check() {
  if ! "$@"; then echo "FAILED $*" >&2; fail=1; fi
}
check python3 -IB scripts/field/east/drive.py "$base-shots"
check node scripts/field/bend/check-lap.mjs "$base"
check node "$c/garden/check-garden.mjs" "$base" Hawthorn ground
check python3 -IB "$c/timing.py"
exit "$fail"
