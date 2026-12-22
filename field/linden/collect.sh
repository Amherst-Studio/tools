#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../../.."
[[ "$1" =~ ^Linden[A-Za-z0-9]*$ ]]
app="Amherst $1.app"
key=$2
shift 2
codesign --verify --deep --strict "$app" || exit 1
[[ "$key" =~ ^[a-z0-9-]+$ ]] || exit 1
for testname in "$@";do
  name=$key-$testname
  out="$PWD/output/$name"
  echo $name;date -u
  case "$testname" in
    stairs|homes|front|deck) bash scripts/field/hawthorn/run.sh "$app" "$name" "$testname";;
    traffic|pond)
      mkdir "$out" || exit 1
      args=(-amherstTest -force-metal -screen-fullscreen 0 -logFile "$out/game.log")
      if [[ "$testname" = traffic ]];then
        AMHERST_OUTPUT="$out" "$app/Contents/MacOS/Amherst" "${args[@]}" -offscreenTour -timingProbe -screen-width 320 -screen-height 180 -lindenTraffic >"$out/terminal.log" 2>&1
      else
        open -g -n -W --env "AMHERST_OUTPUT=$out" "$PWD/$app" --args "${args[@]}" -screen-width 1920 -screen-height 1080 -pondSkipTour >"$out/terminal.log" 2>&1
      fi
      grep '^AMHERST' "$out/game.log" > "$out/run.txt"
      if grep -E 'Exception:|Shader error:|^AMHERST failed|^AMHERST FilteredPaint fallback' "$out/game.log"; then exit 1; fi
      if [[ "$testname" = traffic ]];then
        grep -F 'AMHERST Pine Street traffic passed in both directions' "$out/run.txt"
      else
        grep -F 'AMHERST pond skip tour passed' "$out/run.txt"
        grep -F 'AMHERST both skips passed' "$out/run.txt"
      fi
      tail -4 "$out/run.txt"
      node scripts/check-captures.mjs "$name";;
    cherry) bash scripts/pavement/replay.sh "$app" "$name";;
    cast) bash scripts/check-cast.sh "$app" "$name";;
    clean|warm) [[ "$app" = "Amherst LindenPond.app" ]] || exit 2
      bash scripts/field/linden/timed.sh "$name" "$testname";;
    *) exit 2;;
  esac
  grep -E '^AMHERST failed|^AMHERST .*passed|Exception:' "$out/game.log" |tail -3 || true
  df -h .|tail -1
done
date -u
