#!/bin/bash
# Run manually on a signed Mac build matching the active source.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
cd "$here/../.."
app="${1:?Pass a signed .app path}"
[[ "$app" = /* ]] || app="$PWD/$app"
codesign --verify --deep --strict "$app"
name=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleExecutable' "$app/Contents/Info.plist")
exe="$app/Contents/MacOS/$name"
[[ -x "$exe" ]]
export AMHERST_OUTPUT="${2:?Choose a fresh output directory}"
mkdir -p "$AMHERST_OUTPUT"
export AMHERST_OUTPUT="$(cd "$AMHERST_OUTPUT" && pwd)"
[[ ! -e "$AMHERST_OUTPUT/base.rgba" && ! -e "$AMHERST_OUTPUT/source.json" && ! -e "$AMHERST_OUTPUT/game.log" ]]
case "${3:-island}" in
 island) cells=(0,1 1,1) ;;
 west) cells=(0,1 0,2) ;;
 *) echo "Expected island or west" >&2; exit 1 ;;
esac
if [[ ! -f "$AMHERST_OUTPUT/cells.csv" ]]; then printf '%s\n' "${cells[@]}" > "$AMHERST_OUTPUT/cells.csv"; fi
cmp "$AMHERST_OUTPUT/cells.csv" <(printf '%s\n' "${cells[@]}")
for file in index.bin world.bin walks.bin gardens.bin aprons.bin paint.bin;do
  cmp "$app/Contents/Resources/Data/StreamingAssets/Amherst/$file" "Unity/Assets/StreamingAssets/Amherst/$file"
done
node --input-type=module <<'NODE'
import {manifest} from './scripts/verge-cells.mjs'
import {readFileSync as read,writeFileSync as write} from 'node:fs'
const source={...JSON.parse(manifest()),pages:2,cells:read(process.env.AMHERST_OUTPUT+'/cells.csv','utf8').trim().split('\n')}
write(process.env.AMHERST_OUTPUT+'/source.json',JSON.stringify(source,null,2)+'\n',{flag:'wx'})
NODE
log="$AMHERST_OUTPUT/game.log"
"$exe" -amherstTest -offscreenTour -timingProbe -groundSurvey -force-metal -screen-fullscreen 0 -screen-width 320 -screen-height 180 -logFile "$log" >"$AMHERST_OUTPUT/terminal.log" 2>&1
if grep -iE 'Shader error:|^ERROR: Shader|Exception:|AMHERST failed|Unhandled Exception' "$log";then exit 1;fi
grep '^AMHERST ground survey passed 2 pages' "$log"
test "$(wc -c <"$AMHERST_OUTPUT/base.rgba")" -eq 524288
