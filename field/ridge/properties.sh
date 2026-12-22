#!/bin/bash
# Preserve the legacy 66-property check, then compare live files to those same bytes.
set -euo pipefail
c=$(cd "$(dirname "$0")" && pwd)
base=.source-versions/hearth-release-01
node scripts/pavement/check-neighbors.mjs --root "$base"
"${AMHERST_PYTHON:-.cache/alignment/tools/bin/python}" -IB "$c/guard63.py" --before "$base" --after .
