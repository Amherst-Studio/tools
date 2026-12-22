#!/bin/bash
# Run all normal loop generators in a fresh staging directory. Only read
# the historical mapping and current grade. Never stage over a prior bake.
set -euo pipefail
cd "$(dirname "$0")/../../.."
root=$PWD
out=${1:?Use a fresh output directory under .cache}
[[ "$out" =~ ^\.cache/([a-zA-Z0-9_-]+/)?[a-zA-Z0-9_-]+$ && ! -L "$out" ]]
mkdir "$out"
stage="$root/$out"
a=Unity/Assets
export AMHERST_GRADE_INPUT="$root/$a/StreamingAssets/Amherst/grading.bin"
mkdir -p "$stage/$a/Resources" "$stage/$a/StreamingAssets/Amherst" "$stage/native"
ln -s "$root/native/data" "$stage/native/data"
ln -s "$root/src" "$stage/src"
ln -s "$root/$a/Amherst" "$stage/$a/Amherst"
(
  cd "$stage"
  node "$root/scripts/cherry.mjs"
  node "$root/scripts/loop-packets.mjs"
)
# Keep district atlas changes outside this property separate.
atlas="$stage/chart"
mkdir -p "$atlas/$a/Resources" "$atlas/native"
ln -s "$root/native/data" "$atlas/native/data"
ln -s "$root/src" "$atlas/src"
ln -s "$root/$a/Amherst" "$atlas/$a/Amherst"
(cd "$atlas" && node "$root/scripts/atlas.mjs")
node scripts/field/east/pack.mjs "$stage"
if [[ "${2:-}" == --verify ]]; then
  for f in "$stage/$a/Resources/"* "$stage/$a/StreamingAssets/Amherst/"*; do cmp "$f" "${f#"$stage/"}";done
fi
