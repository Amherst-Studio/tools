#!/bin/bash
# Match all cameras across two signed builds, including opposite sides
# of three tile edges. Keep the current player's progress untouched.
set -eu -o pipefail
cd "$(dirname "$0")/.."
tag="${1:-roofcheck-$(date -u +%Y%m%dT%H%M%SZ)}"
[[ "$tag" =~ ^[a-zA-Z0-9_-]+$ ]] || exit 1
before="${2:-Amherst Wayside.app}"
after="${3:-Amherst Rooflines.app}"
export AMHERST_VIEWS="$PWD/scripts/houseline-views.csv"
for pass in before after;do
    app="$before"
    if [ "$pass" = after ];then app="$after";fi
    codesign --verify --deep --strict "$app"
    folder="$tag-$pass"
    export AMHERST_OUTPUT="$PWD/output/$folder"
    mkdir "$AMHERST_OUTPUT"
    log="$AMHERST_OUTPUT/game.log"
    "$app/Contents/MacOS/Amherst" -amherstTest -offscreenTour -timingProbe -gableTour \
      -force-metal -screen-fullscreen 0 -screen-width 320 -screen-height 180 \
      -logFile "$log" >"$AMHERST_OUTPUT/terminal.log" 2>&1
    grep '^AMHERST' "$log" >"$AMHERST_OUTPUT/run.txt"
    if grep -Ei 'shader error:|Exception:|AMHERST failed|Unhandled' "$log";then exit 1;fi
    if [ "$pass" = after ];then
        test "$(grep -c '^AMHERST houses ' "$log")" -eq "$(wc -l <"$AMHERST_VIEWS")"
    fi
    node scripts/check-captures.mjs "$folder"
done
node scripts/houseline-difference.mjs "$tag-before" "$tag-after"
