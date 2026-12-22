#!/bin/bash
# Offline checks of the signed games and their captured runs. No game launches.
set -euo pipefail
cd "$(dirname "$0")/../../.."
p="${AMHERST_PYTHON:-.cache/alignment/tools/bin/python}"
export OPENBLAS_NUM_THREADS=1
c=scripts/field/brook
f=scripts/field/linden
k=output/brookside-release
python3 -IB "$c/evidence.py"
"$p" -IB "$c/side.py" --player 'Amherst LindenBrook.app' --snapshot linden-brook-01 --changes "$c/first.json" \
 --manifest 092720e6f3b3be20ac56ef7bd7601737cc56f6b8acecf6f34ab2d36b476252bb \
 --dll 469aa6cfba05b6611dcff45df42b3b58f3c88136b9ccc39bc34ac2aa227e1ad4 --cdhash 562c59db526b1abbafa685c7ee9eca4c083c0a4c
"$p" -IB "$c/side.py" --player 'Amherst LindenBrookside.app' --snapshot linden-brook-02 --changes "$c/side.json" \
 --manifest 7a7a5316875fefd2b03854d2475c3c59d67154702861f61dec2ed4508bf3f0e5 \
 --dll 9def07053b5c717ec5928a709ecdbd02910b5296db79bb83847268666b395c72 --cdhash 65df42d2290ef15e58fe569cf13e3f57a820ff32
python3 -IB "$c/check-prefs.py"
python3 -IB "$c/arclength.py" "$k-traffic"
python3 -IB "$f/check-stairs.py" "$k" LindenBrookside
python3 -IB "$f/steering.py" output/linden-before-cherry "$k-cherry"
for m in detail crawl;do python3 -IB "$c/wheels.py" "$k-$m" output/brook-release-clean;done
for m in clean warm;do python3 -IB "$c/service.py" "output/linden-pond-$m" "$k-$m";done
node "$c/side.mjs" "$k" LindenBrookside
"$p" -IB "$c/middle/verify.py" "$c/side/MiddleArrows.cs"
node "$c/school-pairs.mjs" school
node "$c/school-pairs.mjs" school brookside-release
node "$c/school-pairs.mjs" middle
# The original packet guard allows only the first garden rule. Verify the
# original and independently check all three additions against that exact code.
node "$f/check-faces.mjs" "$f/pond/GablesGarden.cs"
node "$c/direct.mjs" "$k-homes"
r=.source-versions/linden-brook-02/Unity/Assets/Resources
node scripts/field/hawthorn/check-homes.mjs --packet "$r/Cherry.bytes" --fronts "$r/BendFronts.bytes" \
  --app LindenBrookside --after "$k-homes"
echo 'Release and gameplay checks passed. See the separate timing, posture and garden checks for quality exceptions.'
