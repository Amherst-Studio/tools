#!/bin/bash
# Compare background planting with the original placement order at runtime.
# Use an isolated player and a new directory for each run.
set -euo pipefail
cd "$(dirname "$0")/.."
key="${1:-woodland-$(date -u +%Y%m%dT%H%M%SZ)}"
app="${2:-Amherst Valley.app}"
[[ "$key" =~ ^[a-zA-Z0-9_-]+$ ]] || exit 1
codesign --verify --strict --deep "$app"
dir="$PWD/output/$key"
mkdir "$dir"
export AMHERST_OUTPUT="$dir" AMHERST_VIEWS="$PWD/scripts/distance-views.csv"
"$app/Contents/MacOS/Amherst" -amherstTest -offscreenTour -timingProbe -checkGrowth -gableTour \
    -force-metal -screen-fullscreen 0 -screen-width 320 -screen-height 180 \
    -logFile "$dir/game.log" >"$dir/terminal.log" 2>&1
grep '^AMHERST' "$dir/game.log" >"$dir/run.txt"
if grep -Eiq 'shader error:|Exception:|AMHERST failed|Unhandled' "$dir/game.log";then exit 1;fi
grep '^AMHERST placements checked' "$dir/run.txt" | tail -1
node scripts/check-captures.mjs "$key"
node scripts/check-woodline.mjs "$key" | tee "$dir/changes.txt"
python3 - "$dir" "${3:-}" <<'PY'
from pathlib import Path
import re,sys
views=[line.split(',')[0] for line in Path('scripts/distance-views.csv').read_text().splitlines()]
def rows(folder):
    text=(Path(folder)/'run.txt').read_text()
    return dict(re.findall(r'^AMHERST woodland (\S+) (.*)$',text,re.M))
stats=rows(sys.argv[1])
assert list(stats)==views
for name,row in stats.items():
    assert (Path(sys.argv[1])/(name+'.png')).is_file()
    assert 'pages=709 ' in row
    if name.endswith('-b'):
        assert 'reused=678 ' in row
if sys.argv[2]:
    prior=rows(Path('output')/sys.argv[2])
    for name in views:
        assert stats[name]==prior[name],(name,stats[name],prior[name])
    print('Matched page reuse, visible crowns, total crowns and height sample counts in',len(stats),'views.')
PY
