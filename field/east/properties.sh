#!/bin/bash
# Keep both immutable geometry sign-offs and verify the delivered delta from Ridgewalk.
set -euo pipefail
c=$(cd "$(dirname "$0")" && pwd)
p="${AMHERST_PYTHON:-.cache/alignment/tools/bin/python}"
ridge=.source-versions/ridgewalk-release-01
hearth=.source-versions/hearth-release-01
(
  cd "$ridge"
  node scripts/homeward/contact-test.mjs
  node scripts/field/hearth/property-check.mjs
)
node scripts/pavement/check-neighbors.mjs --root "$hearth"
"$p" -IB "$ridge/scripts/field/ridge/guard63.py" --before "$hearth" --after "$ridge"
node scripts/homeward/contact-test.mjs
"$p" -IB "$c/guard.py" --before "$ridge" --after .
node scripts/pavement/drive-check.mjs
node scripts/pavement/orchard-check.mjs
