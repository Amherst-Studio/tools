#!/bin/bash
# Ground and traffic evidence is drawn from a particular signed player.
set -euo pipefail
cd "$(dirname "$0")/../../.."
app=${1:-"Amherst Junction.app"}
key=${2:-junction-verified}
[[ "$key" =~ ^[a-z0-9-]+$ && "$app" == *.app && -d "$app" ]]
c=scripts/field/junction
p=.cache/alignment/tools/bin/python
base="output/$key"
"$p" -IB "$c/check.py" --control --player "Amherst Whitney.app" > /dev/null
"$p" -IB "$c/check.py" --player "$app"
node "$c/check-stops.mjs" --packed
node "$c/stop-ortho.mjs"
node "$c/check-supports.mjs" --packed
node "$c/check-ortho.mjs"
"$p" -IB "$c/check-register.py"
"$p" -IB "$c/check-crossings.py" Unity/Assets
"$p" -IB "$c/check-shoulders.py"
node scripts/field/strong/town/scan.mjs --strong --whitney --junction --summary
node "$c/entry/check-9460.mjs"
node "$c/entry/check-9465.mjs"
node "$c/entry/check-near-far.mjs"
node "$c/check-far.mjs"
"$p" -IB "$c/check-walk.py" --survey
"$p" -IB "$c/check-woodland.py"
"$p" -IB "$c/check-junction-ground.py"
"$p" -IB "$c/junction_atlas.py" check "$base-ground" Unity/Assets/Resources/DistantStreets.jpg
node "$c/compare.mjs" --inspect "$base"
node "$c/check-pole-views.mjs" "$base-distance"
node scripts/check-captures.mjs "$key-seam"
grep -q 'AMHERST Junction map searches 2 crossing holds 4 passed' "$base-drive/run.txt"
"$p" -IB "$c/check-drive.py" "$base-drive" "$app"
node "$c/visible.mjs" "$base-walk"
python3 -IB "$c/check-yield.py" "$base-walk"
python3 -B "$c/encode.py" "$base-film" --check-only --verify "$base-walk"
node "$c/visible.mjs" "$base-film" --all
"$p" -IB "$c/encode-drive.py" "$base-ride" "$app" --check-only --verify "$base-drive"
echo "Verified Whitney at Main in $app and $key"
