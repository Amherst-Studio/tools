#!/bin/bash
# Encode and verify only a complete native film. Supply optional second
# capture directory to compare movement and gaze before encoding.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
dir=${1:?Path to recorded output, for example output/grove-film}
node "$here/check-film.mjs" "$@"
count=$(awk '/^AMHERST Court 3515 film passed frames=/ {split($6,field,"=");print field[2]}' "$dir/game.log")
[[ "$count" =~ ^[0-9]+$ && "$count" -eq "$(find "$dir/frames" -type f -name '*.jpg' |wc -l)" ]]
ffmpeg -nostdin -v error -n -threads 2 -framerate 30 -start_number 0 -i "$dir/frames/%04d.jpg" \
  -c:v libx264 -threads 2 -crf 16 -preset veryfast -pix_fmt yuv420p -movflags +faststart "$dir/walk.mp4"
result=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height,nb_frames -of csv=p=0 "$dir/walk.mp4")
printf '%s\n' "$result"
[[ "$result" == "1920,1080,$count" ]]
