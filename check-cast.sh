#!/bin/bash
# Run only a player containing the CastCheck hook. Keep each result, including
# failed runs, in its own folder. The fixed camera step is not a benchmark.
set -euo pipefail
cd "$(dirname "$0")/.."
app=${1:?pass the .app bundle}
key=${2:-"cast-$(date -u +%Y%m%dT%H%M%SZ)"}
[[ "$key" =~ ^[a-zA-Z0-9_-]+$ && "$app" = *.app ]]
[[ "$app" = /* ]] || app="$PWD/$app"
codesign --verify --deep --strict "$app"
exe="$app/Contents/MacOS/$(/usr/libexec/PlistBuddy -c 'Print :CFBundleExecutable' "$app/Contents/Info.plist")"
[[ -x "$exe" ]]
mkdir -p output
folder="$PWD/output/$key"
mkdir "$folder"
log="$folder/game.log"
args=(-amherstTest -castCheck -force-metal -screen-fullscreen 0 -logFile "$log")
if [[ "${CAST_BLINK:-0}" = 1 ]]; then args+=(-castBlink);fi
if [[ "${CAST_FILM:-0}" = 1 ]]; then
    command -v ffmpeg >/dev/null
    command -v ffprobe >/dev/null
    args+=(-castFilm)
fi
status=0
if [[ "${CAST_WINDOW:-0}" = 1 ]]; then
    open -g -n -W --env "AMHERST_OUTPUT=$folder" "$app" --args "${args[@]}" -screen-width 1920 -screen-height 1080 >"$folder/terminal.log" 2>&1 || status=$?
else
    AMHERST_OUTPUT="$folder" "$exe" "${args[@]}" -offscreenTour -timingProbe -screen-width 320 -screen-height 180 >"$folder/terminal.log" 2>&1 || status=$?
fi
grep '^AMHERST' "$log" >"$folder/run.txt" || true
grep '^AMHERST cast' "$folder/run.txt" || true
if grep -iE 'Shader error:|^ERROR: Shader|Exception:|AMHERST failed|AMHERST cast fault|Unhandled Exception' "$log"; then status=1;fi
if [[ "${CAST_FILM:-0}" = 1 ]]; then
    if [[ "${CAST_WINDOW:-0}" = 1 ]]; then target='native HUD';else target=offscreen;fi
    grep -q "^AMHERST cast film finished 415 frames 30 Hz fixed step $target" "$folder/run.txt" || status=1
    if [[ $status -ne 0 ]]; then exit "$status";fi
    ffmpeg -nostdin -v error -n -threads 2 -framerate 30 -start_number 0 -i "$folder/frames/%04d.jpg" \
        -c:v libx264 -threads 2 -crf 16 -preset veryfast -pix_fmt yuv420p -movflags +faststart "$folder/cherry.mp4"
    info=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height,nb_frames -of csv=p=0 "$folder/cherry.mp4")
    echo "$info"
    [[ $info = 1920,1080,415 ]]
    exit
fi
if [[ "${CAST_WINDOW:-0}" = 1 ]]; then
    grep -q '^AMHERST cast target native HUD' "$folder/run.txt" || status=1
else
    grep -q '^AMHERST cast target offscreen' "$folder/run.txt" || status=1
fi
node scripts/check-captures.mjs "$key" || status=1
if [[ "${CAST_BLINK:-0}" = 1 ]]; then
    grep -q '^AMHERST cast testing standing idle' "$folder/run.txt" || status=1
fi
node scripts/check-cast.mjs "$key" || status=1
exit "$status"
