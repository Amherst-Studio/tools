#!/bin/bash
# Rebuild all eight derived files outside the Unity project and compare them.
# Keep the original .source-versions/hearth-release-01 read-only.
set -euo pipefail
cd "$(dirname "$0")/../../.."
root=$PWD
loc=${1:?choose a fresh directory under .cache}
[[ "$loc" =~ ^\.cache/[[:alnum:]][[:alnum:]_-]*$ && ! -L "$loc" ]]
mkdir "$loc"
out="$root/$loc"
chart="$out/chart"
mkdir -p "$chart/Unity/Assets/Resources" "$chart/native"
ln -s "$root/native/data" "$chart/native/data"
ln -s "$root/src" "$chart/src"
ln -s "$root/Unity/Assets/Amherst" "$chart/Unity/Assets/Amherst"
export AMHERST_GRADE_INPUT="$root/Unity/Assets/StreamingAssets/Amherst/grading.bin"
( cd "$chart" && node "$root/scripts/atlas.mjs" )
node scripts/field/ridge/pack.mjs "$out/image" "$chart/Unity/Assets/Resources"
for name in Resources/{RidgeRoof.bytes,RidgeLot.bytes,CurbMargins.bytes,Central.png,Roofscape.bytes} StreamingAssets/Amherst/{world,index,walks}.bin; do
    cmp "$out/image/Unity/Assets/$name" "Unity/Assets/$name"
done
echo "All eight outputs reproduce installed bytes"
