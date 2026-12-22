#!/bin/bash
# Run from project root. Default is offscreen wheel QA, no display timing claim.
set -euo pipefail
app=${1:?Pass the .app path}
key=${2:?Use a fresh output name}
mode=${3:-replay}
[[ "$key" =~ ^[a-z0-9-]+$ && "$app" = *.app ]]
[[ "$app" = /* ]] || app="$PWD/$app"
codesign --verify --deep --strict "$app"
name=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleExecutable' "$app/Contents/Info.plist")
exe="$app/Contents/MacOS/$name"
export AMHERST_OUTPUT="$PWD/output/$key"
log="$AMHERST_OUTPUT/game.log"
args=(-amherstTest -eastDrive -checkPaint -force-metal -screen-fullscreen 0 -logFile "$log")
case "$mode" in
  replay) args+=(-wheelReplay -offscreenTour -timingProbe -screen-width 320 -screen-height 180);;
  window)
    if ioreg -n Root -d1 | grep -F '"CGSSessionScreenIsLocked"=Yes' >/dev/null; then
      echo 'A focused window requires an unlocked display.' >&2; exit 2
    fi
    args+=(-manualRide -pacedRide -screen-width 1920 -screen-height 1080);;
  *) exit 2;;
esac
mkdir "$AMHERST_OUTPUT"
if [[ "$mode" = window ]]; then
    open -n -W --env "AMHERST_OUTPUT=$AMHERST_OUTPUT" "$app" --args "${args[@]}"
else
    "$exe" "${args[@]}" >"$AMHERST_OUTPUT/terminal.log" 2>&1
fi
grep '^AMHERST' "$log" >"$AMHERST_OUTPUT/run.txt"
if grep -Ei 'Shader error:|^ERROR: Shader|Exception:|AMHERST failed|AMHERST FilteredPaint fallback' "$log";then exit 1; fi
grep -F 'AMHERST Eastbank frontage' "$log"
grep -F 'AMHERST keyboard' "$log"
python3 -B "$(dirname "$0")/drive.py" "$AMHERST_OUTPUT"
