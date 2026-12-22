#!/bin/bash
# Run from a full local checkout with Westgate control data and the local
# evidence archives. Recheck an existing native capture without launching.
set -euo pipefail
cd "$(dirname "$0")/../../.."
app=${1:-"Amherst Strong.app"}
key=${2:-strong-verified}
ground=${3:-output/strong-check}
[[ "$key" =~ ^[a-z0-9-]+$ && "$app" == *.app && -d "$app" ]]
c=scripts/field/strong
p=.cache/alignment/tools/bin/python
python3 -IB scripts/check-unityfs.py "$app"
codesign --verify --deep --strict "$app"
cmp "Unity/Assets/StreamingAssets/Credits.txt" "$app/Contents/Resources/Data/StreamingAssets/Credits.txt"
node "$c/check-evidence.mjs"
"$p" -IB "$c/design-ties.py" | cmp "$c/stations.json" -
.cache/roof-scan/venv/bin/python -IB "$c/pole-evidence.py" | cmp "$c/pole-evidence.json" -
node "$c/check-warning.mjs" --packed
"$p" -IB "$c/check.py" --control --player "Amherst Westgate.app" >/dev/null
"$p" -IB "$c/check.py" --player "$app" >/dev/null
for check in check-stand check-strong-ground check-strong-paint check-landings check-rule;do
    "$p" -IB "$c/$check.py"
done
"$p" -IB "$c/strong_atlas.py" check "$ground" Unity/Assets/Resources/DistantStreets.jpg
node "$c/compare.mjs" --inspect "output/$key-views" "output/$key-extra"
"$p" -IB "$c/check-drive.py" "output/$key-drive" "$app"
node "$c/visible.mjs" "output/$key-walk"
python3 -B "$c/encode.py" "output/$key-film" --check-only --verify "output/$key-walk"
node "$c/visible.mjs" "output/$key-film" --all
echo "Verified Wildwood at Strong Street in $app and $key"
