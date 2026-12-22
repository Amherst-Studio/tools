#!/bin/bash
# Rebuild only the proposed parcel and the files required to inspect it.
# Stage every writer in a fresh, exclusive location. Do not touch a player.
set -euo pipefail
cd "$(dirname "$0")/../../.."
export OPENBLAS_NUM_THREADS=1
py="${AMHERST_PYTHON:-.cache/alignment/tools/bin/python}"
d=scripts/field/gables
test "$#" -eq 1 || { echo 'Supply a new study name' >&2;exit 2; }
[[ "$1" =~ ^[a-zA-Z0-9_-]+$ ]]
dir=.cache/gables-"$1"
[[ ! -e "$dir" && ! -L "$dir" && ! -L .cache ]]
node "$d/lot/assemble4591.mjs" "$dir"
a=$dir/Unity/Assets
cs=$a/Amherst
res=$a/Resources
mkdir -p "$dir/scripts/field/east" "$dir/scripts/field/bend" "$dir/cells" "$cs"
for file in loop-sites door-yard hillside orchard-garden orchard-decks check-orchard field/east/garden field/bend/house architecture check-loop front-lawns;do
  cp "scripts/$file.mjs" "$dir/scripts/$file.mjs"
done
for file in Neighborhood Rooflines WorldData Stroll Skyline BendFronts BendHouses;do
  cp "Unity/Assets/Amherst/$file.cs" "$cs/"
done
cp "$d/step/GablesStep.cs" "$cs/"
for change in lot/register-yard lot/deck contact/check contact/radius migration/loop migration/architecture migration/lawns lot/roof fronts/hooks step/hooks house8/house8;do
  (cd "$dir" && patch -s -p1 -F0 < "../../$d/$change.patch")
done
cmp "$cs/BendHouses.cs" "$d/house8/BendHouses.cs"
node "$d/cell/cell.mjs" --registry "$dir/scripts/loop-sites.mjs" --emit "$dir/cells"
"$py" -IB "$d/cell/verify.py" "$dir/cells"
node "$d/contact/trial.mjs" "$dir"
node "$d/cell/replay.mjs" "$dir"
node "$d/migration/masks.mjs" --out "$dir/mask"
node "$d/migration/masks.mjs" --check "$dir/mask"
node "$d/migration/replay.mjs" "$dir"
node "$d/migration/check-lawns.mjs" "$dir"
cp "$d/leaves/BendLeaves.bytes" "$res/"
GIS_PYTHON="$py" bash "$d/leaves/check.sh" "$res" "$d/fronts/private-gables.json"
PYTHON="$py" bash "$d/fronts/check-fronts.sh" "$res" "$res/BendLeaves.bytes" "$dir/fronts"
cp "$dir/fronts/BendFronts.bytes" "$res/"
for file in BendFronts Stroll;do cmp "$cs/$file.cs" "$dir/fronts/Unity/Assets/Amherst/$file.cs";done
"$py" -IB "$d/fronts/check-fronts-runtime.py" "$a" "$cs" "$res/BendFronts.bytes" "$res/BendLeaves.bytes"
"$py" -IB "$d/house8/check-house8.py" --assets "$a" --original Unity/Assets/Amherst
"$py" -IB "$d/step/check-step.py" "$res" "$dir/step"
# The roof finish is an independently checked derivative. Keep the raw
# pack intact for comparison with the surveyed shell and source contact tests.
mkdir "$dir/finish"
node "$d/lot/roof.mjs" "$dir" "$dir/finish/Cherry.bytes"
node "$d/migration/finish.mjs" --study "$dir"
echo "Verified 4591 study at $dir. Native integration pending."
