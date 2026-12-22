"""Compare the last stretch on State Street. Use a full native ride or the
shorter -stateDrive replay. The latter starts at rest, after streaming settles.
"""
from pathlib import Path
import csv,json,sys
def report(key):
    folder=Path('output')/key
    short=(folder/'approach.csv').is_file()
    with (folder/('approach.csv' if short else 'trip.csv')).open() as src:
        rows=[{k:float(v) for k,v in row.items()} for row in csv.DictReader(src)]
    seen=[r for r in rows if -288<=r['east']<=-176 and -2840<=r['south']<=-2805]
    assert len(seen)>125 and seen[0]['east']<-285 and seen[-1]['east']>-178
    assert all(a['east']<=b['east']+.1 for a,b in zip(seen,seen[1:]))
    def quantile(name,p):
        return sorted(r[name] for r in seen)[int(p*(len(seen)-1))]
    return dict(build=key,test='from rest' if short else 'continuous ride',updates=len(seen),
                p95_ms=quantile('ms',.95),p99_ms=quantile('ms',.99),max_ms=quantile('ms',1),
                late=sum(r['ms']>1000/30 for r in seen),over_66_ms=sum(r['ms']>2000/30 for r in seen),
                draw_p99_ms=quantile('draw',.99),draw_max_ms=quantile('draw',1),
                stream_max_ms=quantile('stream',1))
print(json.dumps([report(key) for key in sys.argv[1:]],indent=2))
