#!/bin/bash
# Run after a native build. Saves are disabled throughout the checks.
set -euo pipefail
cd "$(dirname "$0")/.."
tag=${1:-amity-$(date -u +%Y%m%dT%H%M%SZ)}
[[ "$tag" =~ ^[a-z0-9-]+$ ]] || exit 1
mode=${2:-views}
case "$mode" in
  views|ranges)
    export AMHERST_VIEWS="$PWD/scripts/amity-$mode.csv"
    for version in original updated; do
      if [ "$version" = updated ]; then app="Amherst Amity Street.app"; else app="Amherst Rooflines.app";fi
      codesign --verify --deep --strict "$app"
      key="$tag-$version"
      export AMHERST_OUTPUT="$PWD/output/$key"
      mkdir "$AMHERST_OUTPUT"
      log="$AMHERST_OUTPUT/game.log"
      "$app/Contents/MacOS/Amherst" -amherstTest -offscreenTour -timingProbe -gableTour \
        -force-metal -screen-fullscreen 0 -screen-width 320 -screen-height 180 \
        -logFile "$log" >"$AMHERST_OUTPUT/terminal.log" 2>&1
      if grep -Ei 'shader error:|Exception:|AMHERST failed|Unhandled' "$log";then exit 1;fi
      grep '^AMHERST' "$log" >"$AMHERST_OUTPUT/run.txt"
      while IFS=, read -r name rest; do test -s "$AMHERST_OUTPUT/$name.png"; done <"$AMHERST_VIEWS"
      if [ "$mode" = views ] && [ "$version" = updated ];then
        grep -q 'AMHERST Jones walk highest step' "$log"
        for cut in parked route evening rain;do test -s "$AMHERST_OUTPUT/$cut.png";done
      fi
      node scripts/check-captures.mjs "$key"
    done
    if [ "$mode" = ranges ];then
      node scripts/houseline-difference.mjs "$tag-original" "$tag-updated" "$AMHERST_VIEWS"
    fi
    ;;
  books)
    for build in rooflines amity;do
      key="$tag-$build"
      AMHERST_PREVIEW="$build" scripts/verify-window.sh "$key" -booksDrive
      python3 scripts/check-handoffs.py "$key" | tee "output/$key/handoffs.txt"
    done
    python3 scripts/branch-timing.py --route books --out "output/$tag-report" "$tag-rooflines" "$tag-amity"
    ;;
  delay)
    AMHERST_PREVIEW=amity scripts/verify-window.sh "$tag-delay" -rotaryDrive -delayTerrain
    python3 scripts/check-handoffs.py "$tag-delay" | tee "output/$tag-delay/handoffs.txt"
    ;;
  *) echo 'Choose views, ranges, books or delay' >&2;exit 2;;
esac
