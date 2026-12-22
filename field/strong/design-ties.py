"""Read-only historical reconstruction from MassDOT 606229 sheets 8, 9 and 18.

Input station, northing, easting, signed radius in US survey feet. Assumed
EPSG 2249. The project maps to x east and z south. These are design records.
"""
import hashlib
import json
from pathlib import Path
import numpy as np
import pyproj

packet = json.loads(Path("scripts/field/strong/evidence.json").read_bytes())
if hashlib.sha256(Path(".cache/farmroad/plans.pdf").read_bytes()).hexdigest() != packet["plan"]["sha256"]:
    raise ValueError("Unexpected plan revision")
tr = pyproj.Transformer.from_crs(2249, 4326, always_xy=True)


def point(p):
    lon, lat = tr.transform(*p)
    return np.round([(lon+72.515)*82350, (42.39-lat)*111090], 3).tolist()


def left(v):
    return np.array([-v[1], v[0]])


def segment(a, b, radius):
    # Counterclockwise turn positive. Offset h is positive on the right.
    d = b-a
    length = np.linalg.norm(d)
    if not radius:
        return lambda t, h=0: a+d*t-left(d)*h/length
    center = (a+b)/2 + left(d)*np.sign(radius)*np.sqrt(radius**2-(length/2)**2)/length
    initial = np.arctan2(*(a-center)[::-1])
    sweep = 2*np.arcsin(length/(2*radius))

    def at(t, h=0):
        angle = initial+t*sweep
        return center + (abs(radius)+np.sign(radius)*h)*np.array([np.cos(angle), np.sin(angle)])

    return at


def line(records):
    intervals = []
    for row, following in zip(records, records[1:]):
        a, n, e, r = row
        b, north, east, _ = following
        intervals.append((a, b, segment(np.array([e,n]), np.array([east,north]), r)))

    def station(u, h=0):
        for a,b,at in intervals:
            if a <= u <= b:
                return at((u-a)/(b-a),h)
        raise ValueError(f"Station out of range {u}")

    return station


strong = line([
    [2534.03, 2968116.1844, 381973.4732, 1000],
    [2616.10, 2968112.9476, 382055.4787, 200],
    [2693.43, 2968127.8290, 382130.8494, 0],
    [2800, 2968168.1693, 382229.4924, 0]])
drive = line([
    [3000, 2968124.2569, 382121.4465, -100],
    [3056.46, 2968069.4067, 382131.1994, 0],
    [3398.95, 2967728.8473, 382094.8554, 45],
    [3450, 2967685.5373, 382116.3619, 0]])
if np.linalg.norm(strong(2683.27)-drive(3000)) > .12:
    raise ValueError("Review tie station 26+83.27")
curves = {
    "C2": segment(strong(2615.76,-15), strong(2666,-14), 225),
    "C3": segment(drive(3021.16,-23.68), strong(2723.13,14.17), -20),
    "C4": segment(strong(2631.64,15), drive(3073.30,14.47), -40)}
stations = [2580,2600,2616.1,2620,2630,2640,2650,2660,2670,2683.27,2693.43,2700,2710,2720,2730,2740,2750,2760,2780,2800]
approach = [3000,3005,3010,3015,3020,3025,3030,3035,3040,3045,3050,3056.46,3070,3080,3090,3100,3140,3200,3250,3300,3364]
geometry = dict(
    strong=[[u,*point(strong(u))] for u in stations],
    wildwood=[[u,*point(drive(u))] for u in approach],
    westApprox=point(strong(2654,25)), eastApprox=point(strong(2709,20)),
    westEdge=point(drive(3081,14.5)), eastEdge=point(drive(3029,-20.2)),
    curb={key:[point(f(t)) for t in np.linspace(0,1,17)] for key,f in curves.items()})
print(json.dumps(geometry,indent=1),end="")
