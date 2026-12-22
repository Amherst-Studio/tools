#!/bin/bash
# Read back a signed player, historical controls and native captures.
set -euo pipefail
cd "$(dirname "$0")/../../.."
app=${1:-"Amherst Whitney.app"}
key=${2:-whitney-verified}
[[ "$key" =~ ^[a-z0-9-]+$ && "$app" == *.app && -d "$app" ]]
c=scripts/field/whitney
p=.cache/alignment/tools/bin/python
base="output/$key"
"$p" -IB "$c/check.py" --control --player 'Amherst Strong.app' >/dev/null
"$p" -IB "$c/check.py" --player "$app"
node "$c/registration.mjs"
node "$c/check-ortho.mjs"
node "$c/check-stops.mjs" --packed
node "$c/check-supports.mjs" --packed
node "$c/rail.mjs" Unity/Assets
node scripts/field/strong/town/scan.mjs --strong --whitney --summary
"$p" -IB "$c/edge-contact.py"
node "$c/entry/check-home10114.mjs"
node "$c/entry/check-near-far.mjs"
"$p" -IB "$c/entry/check-house.py" --packed
"$p" -IB "$c/check-walk.py" --survey
for check in check-whitney-ground check-whitney-lanes check-vegetation check-verge;do
  "$p" -IB "$c/$check.py"
done
"$p" -IB "$c/whitney_atlas.py" check "$base-ground" Unity/Assets/Resources/DistantStreets.jpg
node "$c/compare.mjs" --inspect "$base-views" "$base-extra"
node "$c/check-shells.mjs" "$base"
node "$c/check-rail.mjs" "$base"
node scripts/check-captures.mjs "$key-distance"
"$p" -IB "$c/check-drive.py" "$base-drive" "$app"
node "$c/visible.mjs" "$base-walk"
python3 -B "$c/encode.py" "$base-film" --check-only --verify "$base-walk"
node "$c/visible.mjs" "$base-film" --all
"$p" -IB "$c/encode-drive.py" "$base-ride" "$app" --check-only --verify "$base-drive"
echo "Verified Harvard Avenue at North Whitney in $app and $key"
