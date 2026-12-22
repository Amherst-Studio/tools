"""Join the preserved test output. No machine counters are read at report time."""
import csv,json,re,statistics
from pathlib import Path
from math import ceil
base=Path("output")
dest=base/"belfry-study"
def directory(run):
    return base/("belfry-"+run)
def rows(run,name):
    with (directory(run)/name).open() as f:
        return list(csv.DictReader(f))
def scene(run):
    log=(directory(run)/'game.log').read_text()
    found={}
    for label,measurements in re.findall(r"^AMHERST gpu (\S+) (.*)$",log,re.M):
        m={k:float(v) for k,v in re.findall(r"(\w+)=([\d.]+)",measurements)}
        if m['samples']>0:
            found[label]=m
    return found
def busy(run,phase):
    return statistics.median([int(r['device']) for r in rows(run,'counters.csv') if r['phase']==phase])
def summary(seq):
    s=sorted(seq)
    return [round(v,2) for v in (statistics.median(s),s[ceil(len(s)*.95)-1],s[-1])]
def trip(run):
    trace=rows(run,'trip.csv')
    log=(directory(run)/'run.txt').read_text()
    assert "window ride passed 1920x1080" in log and "window departure 1920x1080 HUD=True" in log
    assert "AMHERST failed" not in log
    stats={k:summary(float(t[k]) for t in trace) for k in ['wall','stream','draw','gpu','present']}
    t=0
    late=no_event=upload=0
    longest=[]
    for i,r in enumerate(trace):
        dt=float(r['wall'])
        seconds=t/1000
        t+=dt
        if dt<=1000/30:continue
        late+=1
        if i==0:continue
        work=trace[i-1]
        code=int(work['stream_events'])
        if code==0:no_event+=1
        if code in (2,32):upload+=1
        longest.append(dict(start=round(seconds,2),ms=round(dt,2),stream=float(work['stream']),event=code,position=[float(work['east']),float(work['south'])]))
    marks=[tuple(map(int,m)) for m in re.findall(r"AMHERST markings retained=(\d+) uploaded=(\d+) bytes=(\d+)",log)]
    baseline=[int(m)*60 for m in re.findall(r"AMHERST approach -?\d+,-?\d+ triangles=(\d+)",log)]
    assert len(marks)==len(baseline)
    first=log.split("AMHERST window departure")[0].count("AMHERST approach ")
    sent=sum(m[2] for m in marks[first:])
    all_bytes=sum(baseline[first:])
    return dict(run=run,frames=len(trace),fps=round(1000*len(trace)/t,2),duration=round(t/1000,2),
                late=late,no_event=no_event,upload=upload,slowest=sorted(longest,key=lambda x:-x['ms'])[:5],
                stats=stats,mark_upload=sent,all_markings=all_bytes)
rides=[trip(k) for k in ['campus','repeat','dense','controlled','sync1','fixed','books']]
pace=scene("limits")
first,second=scene('scene'),scene('shadow')
assert first.keys()==second.keys() and len(first)==6
drive=rides[-1]
device=[int(r['device_pct']) for r in rows('books','gpu.csv')]
assert len(device)>=100
chart = [
    '# Amherst Belfry on the M1 Pro',
    '',
    'All camera and driving tests here used 1920 × 1080. The window tests include the HUD. The first two tables separate GPU time per frame from the share of time the whole Mac reports its GPU busy.',
    '',
    '## What the renderer spent on Cherry Lane',
    '',
    'The same offscreen camera stayed parked for each test. GPU times are medians from Unity in milliseconds. Removing a tree also removes its shadow, so the differences overlap.',
    '',
    '| Rendered scene | Before shadow change | After |',
    '|---|---:|---:|',
]
for key,label in [('intact','Complete view'),('without-sun-shadows','Sun shadows off'),('without-trees','Ordinary trees and forest off'),('without-distance','Skyline, distant markings and forest off'),('without-ao','Ambient occlusion off'),('restored','Complete view again')]:
    chart.append(f"| {label} | {first[key]['gpu50']:.2f} | {second[key]['gpu50']:.2f} |")
chart.extend([
    '', '## Display pacing', '',
    'The original display setting in the test build before the shadow change used every refresh of the 120 Hz panel. The new setting requests every second refresh during play and every fourth in menus or after six seconds at rest. The parked comparisons sampled the same view. They measure briefly and include the compositor and other apps.',
    '',
    '| Window test | Updates per second | Median GPU busy |',
    '|---|---:|---:|',
])
original=[float(m) for m in re.findall(r'^AMHERST gpu sync1 .*?fps=([\d.]+)',(directory('pace')/'game.log').read_text(),re.M)]
assert len(original)==2
chart.append(f"| Original setting, two passes | {' and '.join(map(str,original))} | {busy('pace','sync1'):g}% |")
for key,label in [('active','Active setting'),('resting','Parked'),('resumed','Active again')]:
    chart.append(f"| {label} | {pace[key]['fps']:.1f} | {busy('limits',key):g}% |")
chart.extend([
    '', '## Driving results', '',
    'The 319 m campus tests include slow runs. All tests used a native window opened in the background. These are elapsed intervals between game updates. Intervals above 33.33 ms missed the 30 fps target. The GPU sample and display timings do not establish the cause of each hitch.',
    '',
    '| Run | Mean updates/s | 95th percentile interval | Worst interval | Over 33.33 ms |',
    '|---|---:|---:|---:|---:|'
])
for r,label in zip(rides, ['Campus with F3','Campus with F3 again','Campus without F3','Campus with a macOS activity request','Campus using every refresh','Campus with software pacing','Cherry Lane to Amherst Books']):
    chart.append(f"| [{label}](../belfry-{r['run']}/timings.txt) | {r['fps']:.1f} | {r['stats']['wall'][1]:.2f} ms | {r['stats']['wall'][2]:.2f} ms | {r['late']:,} / {r['frames']:,} |")
chart.extend([
    '', '## Cherry Lane to Amherst Books under shared load', '',
    '**Both Crossroads and Belfry were rendering near the end of the drive.** The window changed focus during the test. These figures describe the combined load on the Mac. This test cannot establish sustained frame rate or GPU use for Belfry on its own.',
    '',
    f"The Mac reported a median of {statistics.median(device):g}% GPU busy over {len(device)} readings taken about two seconds apart. The 95th percentile was {summary(device)[1]:g}%. It reached 100% in {device.count(100)} samples. These are [whole-device readings](../belfry-books/gpu.csv).",
    '',
    f"In {drive['no_event']:,} of {drive['late']:,} late updates, the preceding update recorded no tile, texture, contact or horizon change. {drive['upload']:,} late updates followed a tile attachment or horizon upload. Other events include retirements and texture changes. Streaming and roads took {drive['stats']['stream'][1]:.2f} ms at the 95th percentile and {drive['stats']['stream'][2]:.2f} ms at peak. GPU time reached {drive['stats']['gpu'][1]:.2f} ms at the 95th percentile.",
    '',
    f"After departure, the game uploaded {drive['mark_upload']/1e6:.1f} MB of distant road-marking vertices. Replacing the entire outer marking layer on each change would have uploaded {drive['all_markings']/1e6:.1f} MB. The difference is {100-100*drive['mark_upload']/drive['all_markings']:.1f}%. This comparison concerns one layer of road markings.",
    '',
    '[Block changes](../belfry-books/handoffs.txt) · [Drive graph](pacing.png) · [Stationary GPU measurements](../belfry-shadow/game.log) · [Raw summaries](profile.json)',
])
(dest/'profile.md').write_text('\n'.join(chart)+'\n')
(dest/'profile.json').write_text(json.dumps(dict(before=first,after=second,pace=pace,rides=rides),indent=2)+'\n')
print('\n'.join(chart[-8:]))
