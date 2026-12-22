#!/bin/bash
# Compare the exact two signed builds. All motion is deterministic offscreen.
set -euo pipefail
cd "$(dirname "$0")/../../.."
c=scripts/field/junction
p=.cache/alignment/tools/bin/python
app="Amherst Lookout.app"
base=output/junction-lookout
"$p" -IB "$c/check.py" --player 'Amherst Junction.app' >/dev/null
"$p" -IB "$c/check.py" --lookout --player "$app"
"$p" -IB "$c/check-walk-lod.py"
node "$c/check-walk-seam.mjs" --negative
node "$c/check-walk-seam.mjs" "$base-seam"
node "$c/entry/check-near-far.mjs"
node "$c/compare.mjs" --inspect "$base"
node "$c/check-pole-views.mjs" "$base-distance"
for mode in views extra landmarks seam distance walk drive;do
  node scripts/check-captures.mjs "junction-lookout-$mode"
  grep -q 'Amherst Lookout.app/Contents/Resources/Data' "$base-$mode/game.log"
done
for mode in drive walk;do
  for f in "$base-$mode"/*.csv; do
    cmp "$f" "output/junction-verified-$mode/${f##*/}"
  done
done
grep -q '^AMHERST Junction map searches 2 crossing holds 4 passed' "$base-drive/run.txt"
"$p" -IB "$c/check-drive.py" "$base-drive" "$app"
node "$c/visible.mjs" "$base-walk"
python3 -IB "$c/check-yield.py" "$base-walk"
echo "Lookout passed the Junction camera, motion and approach tests"
