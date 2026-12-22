#!/bin/bash
# Installed applications, control comparison and behavior captures.
# Keep strict image and time budgets separate, including all failures.
set -euo pipefail
cd "$(dirname "$0")/../../.."
p="${AMHERST_PYTHON:-.cache/alignment/tools/bin/python}"
export OPENBLAS_NUM_THREADS=1
c=scripts/field/linden
python3 -IB "$c/evidence.py"
"$p" -IB "$c/check.py" --snapshot linden-native-01 --changes "$c/first.json" \
  --player 'Amherst Linden.app' --cdhash 0b9e7a0a98d7b28eac34ce1661e33020d9a354c6 \
  --manifest 5135436f241bff60a12acb317106b1290033ceccf6fbc6b1080de81486505714 \
  --dll 7987bf7339f061af5802fb9642a6dd9ada6121f616b6e0588da403b3150cc960
"$p" -IB "$c/check.py" --snapshot linden-pond-01 --changes "$c/pond.json" \
  --player 'Amherst LindenPond.app' --cdhash 8f2c0e335c5538afdab7282f2efb1c0f03f5359b \
  --manifest a87b16f4944cccc35cb7a1e40ccd99acc25d04dcc054b79705d51b8635cb6217 \
  --dll bbaf2ea3dd004f495ee80843ae43f263165c7be6a91dfa2afcecc87f53801225
node scripts/check-captures.mjs linden-release-{traffic,cast,cherry,stairs,homes} linden-pond-pond
python3 -IB "$c/check-stairs.py" output/linden-release
python3 -IB "$c/steering.py" output/linden-before-cherry output/linden-release-cherry
node "$c/check-faces.mjs" "$c/pond/GablesGarden.cs"
r=.source-versions/linden-pond-01/Unity/Assets/Resources
node scripts/field/hawthorn/check-homes.mjs --packet "$r/Cherry.bytes" --fronts "$r/BendFronts.bytes" \
  --app Linden --after output/linden-release-homes
echo 'Package and gameplay evidence passed. For strict budgets run check:linden:visual and check:linden:timing separately.'
