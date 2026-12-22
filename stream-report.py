"""Paired tests only. No alignment between the CPU markers, display,
and GPU times is assumed. They can be reported in different frames."""
import csv,json,sys
from pathlib import Path
def times(label):
    with (Path('output')/label/'trip.csv').open() as f:
        route=[{k:float(v)for k,v in row.items()}for row in csv.DictReader(f)]
    def stats(x0,z0,x1,z1):
        area=[row for row in route if x0<row['east']<x1 and z0<row['south']<z1]
        assert len(area)>30
        return dict(samples=len(area),max_stream_ms=max(row['stream']for row in area),
                    max_update_ms=max(row['ms']for row in area),
                    over_33ms=sum(row['ms']>1000/30 for row in area))
    return dict(run=label,leaving_loop=stats(565,-1132,580,-1117),
                approaching_pond=stats(-86,-2611,-60,-2600))
print(json.dumps([times(label)for label in sys.argv[1:]],indent=2))
