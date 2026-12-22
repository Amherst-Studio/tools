"""Read the player's full 6009 trace. Check forward and reverse feet, all rises and both camera transitions."""
from pathlib import Path
import csv, math, sys
base=Path(sys.argv[1])
assert "AMHERST East climb passed 226 samples 12 views 10 level checks" in (base/"run.txt").read_text()
with (base/"east-rear.csv").open() as f:
    rows=list(csv.DictReader(f))
assert len(rows)==226
cuts=[]
levels=[set(),set()]
last=0
for i,row in enumerate(rows):
    a={k:float(v) for k,v in row.items() if k!="key"}
    assert all(math.isfinite(x) for x in a.values())
    paused=89<i<=136
    assert a['frame']==i and row["key"]==("None" if i==0 else "E" if paused else "W")
    assert abs(a["advance"]-(0 if i==0 or paused else 1.63/30))<.0004
    assert abs(a["stepY"])<.081
    if i:
        assert abs(a["floor"]-prev["floor"]-a["stepY"])<.00002
        assert abs(math.hypot(a["u"]-prev["u"],a["v"]-prev["v"])-a["advance"])<.0001
    if a["first"]!=last:cuts.append(i)
    last=a["first"]
    assert last in (0,1)
    if last:assert a["arm"]<.001 and abs(a["eyeY"]-a["floor"]-1.648)<.0171
    else:assert a["arm"]>2.91
    if 89<=i<=136:assert abs(a["v"]+6.034)<.012 and last==1
    for n in range(5):
        if abs(a["v"]+8.684487+.312*n)<.031:
            assert abs(a["floor"]+15.02+.16272797*n)<.002
            levels[int(i>136)].add(n)
    prev=a
assert levels==[set(range(5))]*2 and len(cuts)==2 and cuts[0]<89 and cuts[1]>136
assert math.hypot(a["u"]-float(rows[0]["u"]),a["v"]-float(rows[0]["v"]))<.066
assert len(list(base.glob("east-back-*.png")))==12
print("Deck 6009 passed in both directions. Camera transitions",cuts)
