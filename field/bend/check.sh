#!/bin/bash
# Replay the complete Bend acceptance checks without invoking the editor or player.
set -euo pipefail
cd "$(dirname "$0")/../../.."
export OPENBLAS_NUM_THREADS=1
p="${AMHERST_PYTHON:-.cache/alignment/tools/bin/python}"
c=scripts/field/bend
bend=.source-versions/bend-release-01
case "$p" in /*) ;; */*) p="$PWD/$p" ;; esac
app="Amherst Bend.app"
prefix=bend-release
base=output/$prefix
"$p" -IB "$c/check.py" --player "$app"
node "$c/leaves.mjs"
node "$c/check-mapping.mjs"
for key in check-fronts-runtime check-horizon; do
  "$p" -IB "$bend/$c/$key.py" "$bend/Unity/Assets"
done
for key in check-fronts make-edge verify-leaves visual1094; do
  "$p" -IB "$c/$key.py"
done
"$p" -IB "$c/bend_atlas.py" --verify Unity/Assets/Resources/DistantStreets.jpg
node "$c/page.mjs"
player_log(){
  grep -F "/$app/Contents/Resources/Data/Managed" "$1/game.log" >/dev/null
  grep -E '^AMHERST device .* Metal 1920x1080 offscreen=True' "$1/game.log"
  if grep -iE 'Shader error:|^ERROR: Shader|Exception:|AMHERST failed|AMHERST FilteredPaint fallback' "$1/game.log";then exit 1;fi
}
for key in binder throat radius tile joint reverse road damp-tile inlet seam wet-detail damp-detail wet-paving damp-paving walk paving loop steps detail distance drape; do
  player_log "$base-$key"
  node scripts/check-captures.mjs "$prefix-$key"
done
player_log output/bend-cherry-road
node scripts/check-captures.mjs bend-cherry-road
"$p" -IB "$c/check_binder.py" --after "$base-binder"
"$p" -IB "$c/check_edge.py" --after "$base-binder"
node "$c/check-views.mjs" --control --reverse
node "$c/check-views.mjs" "$base" --reverse
node scripts/field/porch/check-switch.mjs "$base" "$bend"
node scripts/field/east/check-distance.mjs "$base" "$bend"
node scripts/field/stroll/check-street.mjs "$base" "$bend"
python3 -IB scripts/field/stroll/encode.py "$base-walk" --trace-only
for mode in clean warm shots;do
  player_log "$base-$mode"
  python3 -IB scripts/field/porch/report.py "$base-$mode"
done
python3 -IB scripts/field/east/drive.py "$base-shots"
node "$c/check-lap.mjs" "$base"
echo 'Bend player and exposed pavement checks passed. Review the broader image comparisons above separately.'
# Independent study. This geometry is not in the signed build.
"$p" -IB "$c/lot.py" | cmp - "$c/lot.json"
for key in shell sash;do node "$c/check-$key.mjs";done
for key in entry grain hedge;do node "$c/study.mjs" "$key";done
node "$c/study-seam.mjs"
node "$c/landing.mjs" output/bend-study --check
node "$c/plates.mjs" output/bend-study --measure
node "$c/plates.mjs" output/bend-study --measure --far
"$p" -IB "$c/placement/audit.py"
(cd "$bend" && "$p" -IB "$c/distance/check.py")
node "$c/distance/future.mjs"
echo '4591 and distant house studies passed offline. Bend has no native house transfer.'
