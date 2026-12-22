#!/bin/bash
# Encode only verified game frames from a single offscreen East Court walk.
set -euo pipefail
cd "$(dirname "$0")/../.."
key=${1:-east-final}
[[ "$key" =~ ^[a-z0-9-]+$ ]]
d="output/$key-east"
node scripts/next-court/native-report.mjs "$d"
count=$(awk '/^AMHERST Court film [0-9]+ frames offscreen fixed 30 Hz/ {print $4}' "$d/game.log")
[[ "$count" =~ ^[0-9]+$ && "$count" -eq 504 ]]
[[ "$(find "$d/frames" -name '*.jpg' -type f |wc -l)" -eq "$count" ]]
ffmpeg -nostdin -v error -n -threads 2 -framerate 30 -start_number 0 -i "$d/frames/%04d.jpg" \
   -c:v libx264 -threads 2 -crf 16 -preset veryfast -pix_fmt yuv420p -movflags +faststart "$d/walk.mp4"
info=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height,nb_frames -of csv=p=0 "$d/walk.mp4")
echo "$info"
[[ "$info" == 1920,1080,"$count" ]]
