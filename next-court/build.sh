#!/bin/bash
# Use the project's reserved preview destination. Preserve every published
# build and refuse to overwrite a candidate, alias or existing preview.
set -euo pipefail
cd "$(dirname "$0")/../.."
key=${1:-"east-$(date -u +%Y%m%dT%H%M%SZ)"}
[[ "$key" =~ ^[a-zA-Z0-9_-]+$ ]]
preview="Amherst Bridges.app"
candidate="Amherst $key.app"
for path in "$preview" "$candidate"; do
    if [[ -e "$path" || -L "$path" ]];then
        echo "Preserving existing $path" >&2
        exit 1
    fi
done
AMHERST_PREVIEW=bridges scripts/unity.sh build
codesign --verify --deep --strict "$preview"
python3 -IB scripts/check-unityfs.py "$preview"
for part in world index kit grading overpasses girders walks paint routes surface;do
    cmp "Unity/Assets/StreamingAssets/Amherst/$part.bin" "$preview/Contents/Resources/Data/StreamingAssets/Amherst/$part.bin"
done
mv -n "$preview" "$candidate"
[[ ! -e "$preview" ]]
codesign --verify --deep --strict "$candidate"
echo "$PWD/$candidate"
