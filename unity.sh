#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
mkdir -p .cache output/unity
version=$(awk '/m_EditorVersion:/{print $2}' Unity/ProjectSettings/ProjectVersion.txt)
for root in "/Applications/Unity/Hub/Editor/$version" "$HOME/Applications/Unity/Hub/Editor/$version" "$HOME/Applications/Unity/$version"; do
  if [[ -f "$root/Unity.app/Contents/MacOS/Unity" ]]; then UNITY_EDITOR=${UNITY_EDITOR:-"$root/Unity.app/Contents/MacOS/Unity"};break;fi
done
case "${1:-build}" in
  quiet)
    export AMHERST_OUTPUT="$PWD/output/survey"
    exec Amherst.app/Contents/MacOS/Amherst -amherstTest -offscreenTour -screen-width 320 -screen-height 180 -screen-fullscreen 0 -force-metal -logFile "$PWD/.cache/survey-player.log" "${@:2}"
    ;;
  light)
    export AMHERST_OUTPUT="$PWD/output/${2:-light}"
    exec Amherst.app/Contents/MacOS/Amherst -amherstTest -lightCheck -screen-width 320 -screen-height 180 -screen-fullscreen 0 -force-metal -logFile "$PWD/.cache/lighting.log" "${@:3}"
    ;;
  check)
    export AMHERST_OUTPUT="$PWD/output/unity"
    exec Amherst.app/Contents/MacOS/Amherst -amherstTest -screen-width 1920 -screen-height 1080 -screen-fullscreen 0 -force-metal -logFile "$PWD/.cache/player.log" "${@:2}"
    ;;
  prepare) method=Prepare ;;
  build) method=Mac ;;
  *) echo 'Usage: scripts/unity.sh prepare|build|check' >&2;exit 2;;
esac
exec "${UNITY_EDITOR:?Point UNITY_EDITOR at Contents/MacOS/Unity inside the editor app}" -batchmode -quit -projectPath "$PWD/Unity" -buildTarget OSXUniversal -executeMethod "BuildAmherst.$method" -logFile "$PWD/.cache/editor-$method.log"
