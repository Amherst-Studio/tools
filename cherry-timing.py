"""Measure the opening Cherry Lane section separately from the full ride.
Keep the initial sample, PNG transition and any stutters in that section."""
from pathlib import Path
import csv,sys,json
run=Path('output')/sys.argv[1]
arrival=[]
for phase in ['start','trip']:
    with (run/(phase+'.csv')).open() as f:
        arrival.extend({k:float(v) for k,v in row.items()}for row in csv.DictReader(f))
stop=next(i for i,row in enumerate(arrival)if row['east']<17 and row['south']< -1622)
times=arrival[:stop+1]
def q(k,p):return sorted(row[k] for row in times)[int(p*(len(times)-1))]
duration=sum(row['ms']for row in times)/1e3
late=[r for r in times if r['ms']>1000/30]
report=dict(units='milliseconds except position in game metres, elapsed seconds and updates per second',
    section='Cherry Lane to the approach at East Pleasant Street',updates=len(times),
    seconds=round(duration,2),average=round(len(times)/duration,2),
    p95=q('ms',.95),p99=q('ms',.99),max=q('ms',1),
    stream_p95=q('stream',.95),stream_max=q('stream',1),
    late=len(late),late_over_66=sum(r['ms']>2000/30 for r in late),
    worst=sorted(late,key=lambda r:-r['ms'])[:5])
print(json.dumps(report,indent=2))
