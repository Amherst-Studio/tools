#!/bin/bash
# One signed Mac player per run, test mode keeps the shared save out of scope.
set -euo pipefail
cd "$(dirname "$0")/../../.."
app=${1:?Supply a signed player}
key=${2:?Use a fresh output name}
mode=${3:?Use stairs, homes, front, rear, deck, stair, radius, tile, damp-tile, joint, reverse, binder, inlet, seam, throat, road, wet-paving, wet-detail, damp-paving, damp-detail, walk or film}
[[ "$key" =~ ^[a-z0-9-]+$ && "$app" = *.app ]]
[[ "$app" = /* ]] || app="$PWD/$app"
codesign --verify --deep --strict "$app"
python3 -IB scripts/check-unityfs.py "$app"
name=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleExecutable' "$app/Contents/Info.plist")
exe="$app/Contents/MacOS/$name"
export AMHERST_OUTPUT="$PWD/output/$key"
args=(-amherstTest -offscreenTour -timingProbe -force-metal -screen-fullscreen 0 -screen-width 320 -screen-height 180)
case "$mode" in
  homes) file=hawthorn/homes.csv;;
  front|rear|deck|stair) file=gables/$mode.csv;;
  binder|seam|throat|inlet) file=stroll/$mode.csv;;
  radius|tile|joint|reverse|road) file=bend/$mode.csv;;
  damp-tile) file=bend/tile.csv;;
  damp-paving|wet-paving) file=porch/paving.csv;;
  damp-detail|wet-detail) file=east/detail.csv;;
  stairs) args+=(-hawthornWalk);;
  walk) args+=(-strollWalk);;
  film) args+=(-strollWalk -strollFilm);;
  *) exit 2;;
esac
if [[ -n "${file:-}" ]]; then
  export AMHERST_VIEWS="$PWD/scripts/field/$file"
  args+=(-gableTour)
  if [[ "$mode" == wet-* ]]; then args+=(-strollRain); fi
  if [[ "$mode" == damp-* ]]; then args+=(-strollDamp); fi
fi
mkdir "$AMHERST_OUTPUT"
log="$AMHERST_OUTPUT/game.log"
"$exe" "${args[@]}" -logFile "$log" >"$AMHERST_OUTPUT/terminal.log" 2>&1
grep '^AMHERST' "$log" >"$AMHERST_OUTPUT/run.txt"
if grep -iE 'Shader error:|^ERROR: Shader|Exception:|AMHERST failed|Unhandled Exception|AMHERST FilteredPaint fallback' "$log";then exit 1;fi
grep -q '^AMHERST device .* Metal 1920x1080 offscreen=True' "$log"
case "$mode" in
  homes|front|rear|deck|stair|radius|tile|joint|reverse|damp-tile|binder|seam|throat|inlet|road|wet-paving|wet-detail|damp-paving|damp-detail) while IFS=, read -r shot fields;do test -s "$AMHERST_OUTPUT/$shot.png";done <"$AMHERST_VIEWS";;
  stairs) grep -i "^AMHERST Hawthorn walk passed" "$log";;
  walk|film) grep -i '^AMHERST .*stroll.*pass' "$log";;
esac
if [[ "$mode" == wet-* ]]; then grep '^AMHERST Stroll rain active' "$log"; fi
if [[ "$mode" == damp-* ]]; then grep '^AMHERST Stroll damp active wet=1.000 rain=0.000' "$log"; fi
node scripts/check-captures.mjs "$key"
