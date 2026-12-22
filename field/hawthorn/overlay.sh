#!/bin/bash
# Materialize only the changed release inputs. Use a fresh directory under .cache.
set -euo pipefail
cd "$(dirname "$0")/../../.."
from=${1:?Supply the result of scripts/field/gables/stage.sh}
out=${2:?Supply a fresh relative directory under .cache}
[[ "$out" =~ ^\.cache/[a-zA-Z0-9_-]+$ && ! -e "$out" && ! -L "$out" && ! -L .cache ]]
d=scripts/field/hawthorn
b=scripts/field/gables
node "$b/migration/finish.mjs" --study "$from"
node "$b/migration/masks.mjs" --check "$from/mask"
a=$out/Unity/Assets
cs=$a/Amherst
res=$a/Resources
s=$a/StreamingAssets/Amherst
mkdir -p "$cs" "$res" "$s"
node "$b/cell/cell.mjs" --registry "$from/scripts/loop-sites.mjs" --assemble "$s"
cp "$from/mask/Unity/Assets/StreamingAssets/Amherst/walks.bin" "$s/"
cp "$from/mask/Unity/Assets/Resources/CurbMargins.bytes" "$res/"
cp "$from/finish/Cherry.bytes" "$res/"
for f in LoopPackets.bytes LoopPlants.json YardSurface.bytes BendFronts.bytes BendLeaves.bytes;do
  cp "$from/Unity/Assets/Resources/$f" "$res/"
done
for f in Neighborhood BendHouses BendFronts GablesStep WorldData Stroll;do
  cp "$from/Unity/Assets/Amherst/$f.cs" "$cs/"
done
cp "$d/garden/GablesGarden.cs" "$cs/"
(cd "$out" && patch -s -F0 -p1 < "../../$d/garden/hooks.patch")
node "$d/garden/check-grade.mjs" "$res"
cp Unity/Assets/Amherst/{Homecoming,PlayCheck}.cs "$cs/"
cp "$d/walk/HawthornWalk.cs" "$cs/"
for change in hooks camera;do
  (cd "$out" && patch -s -F0 -p1 < "../../$d/walk/$change.patch")
done
echo "Hawthorn trial inputs ready at $a."
