"""Evidence check only. Read local sources from the project root without network or writes."""
from pathlib import Path
import hashlib
import io
import json
import subprocess
import sys
import warnings

import numpy as np

here = Path(__file__).resolve()
packet = json.loads(here.with_suffix(".json").read_bytes())
cache = Path(".cache")
stations = {
    "west": [568,572,576,580,584,586,587.4],
    "east": [611,613,615,619,623,627,631],
    "north": [1018,1022,1026,1030,1034,1036,1038],
    "south": [1061,1063,1065,1069,1073,1077,1081],
}


def verified(path, digest):
    data = path.read_bytes()
    if hashlib.sha256(data).hexdigest() != digest:
        raise ValueError(f"Unexpected SHA-256 for {path}")
    return data


def ground():
    import laspy
    import pyproj
    src = packet["source"]["laser"]
    root = cache / "roof-scan" / src["project"]
    meta = json.loads(verified(root/"ept.json", src["eptSHA256"]))
    if str(meta["srs"]["horizontal"]) != "3857":
        raise ValueError("Incorrect lidar projection")
    w,n,e,s = src["bounds"]
    tr = pyproj.Transformer.from_crs(3857,4326,always_xy=True)
    rows = []
    for name, count, sha, kept in src["blocks"]:
        path = root/"ept-data"/name
        if not path.exists():
            path = cache/"whitney-survey"/name
        b = verified(path,sha)
        las = laspy.read(io.BytesIO(b),laz_backend=laspy.LazBackend.Lazrs)
        lon,lat = tr.transform(np.asarray(las.x), np.asarray(las.y))
        x,z = (lon+72.515)*82350, (42.39-lat)*111090
        region = (x>=w)&(x<=e)&(z>=n)&(z<=s)&(las.withheld==0)
        if len(x)!=count or int(region.sum())!=kept:
            raise ValueError(f"Point count changed in {name}")
        sel = region&(las.classification==2)
        rows.append(np.column_stack((x[sel],z[sel],np.asarray(las.intensity)[sel])))
    return np.concatenate(rows).T


def surveys():
    import shapely as sh
    sys.path.insert(0,"scripts")
    from amherst_2009 import read
    source = packet["source"]["town"]
    verified(cache/"alignment/Amherst_MA_Basemap_2009.lpk",source["sha256"])
    with warnings.catch_warnings():
        warnings.filterwarnings("ignore", message="organizePolygons.*", category=RuntimeWarning)
        polygon = next(g for i,t,g in read("ROAD",(546,1098,655,998)) if i==source["fid"] and t=="RD-PAV")
    polygon = polygon.intersection(sh.box(546,998,655,1098))
    rows = {}
    for arm, positions in stations.items():
        along_z = arm in ("north","south")
        sections = []
        for u in positions:
            line = [(580,u),(620,u)] if along_z else [(u,1030),(u,1070)]
            section = polygon.intersection(sh.LineString(line))
            if section.geom_type!="LineString" or section.is_empty:
                raise ValueError(f"Expected one road section on {arm} at {u}")
            edges = sh.get_coordinates(section)[:,0 if along_z else 1]
            sections.append([u,edges.min(),edges.max(),edges.mean(),np.ptp(edges)])
        rows[arm] = np.round(sections,4).tolist()
    return rows


def fit(rows):
    u,_,_,mid,width = np.asarray(rows).T
    m,b = np.polyfit(u,mid,1)
    return [float(m),float(b),float(np.median(width)/np.hypot(1,m))]


def edges(arm, fit_values, x,z,value):
    # Compare the road interior with the nearer verge at 3.8–4.3 m.
    # Threshold is a fraction of the local difference. Output is a diagnostic,
    # especially uncertain in the presence of shade, recycled asphalt or walks.
    u,v = (z,x) if arm in ("north","south") else (x,z)
    mask = (u>=stations[arm][0])&(u<=stations[arm][-1])
    m,b,_ = fit_values
    distance = (v[mask]-m*u[mask]-b)/np.hypot(1,m)
    samples = value[mask]
    profile = np.array([np.median(samples[abs(distance-k*.1)<.2]) for k in range(-50,51)])

    def boundary(sign):
        y = profile[::sign][50:]
        low,high = np.median(y[:14]),np.median(y[38:44])
        if high<=low or not np.isfinite(y).all():
            raise ValueError(f"Cannot separate verge on {arm}")
        # Pick a single transition in each half-profile, penalizing isolated
        # bright or dark bands inside the wrong side of the edge.
        idx = np.arange(14,47)
        cuts = []
        for fraction in (.35,.45,.5,.55,.65):
            bright = y[idx] > low+fraction*(high-low)
            errors = [int(bright[:j].sum()+(~bright[j:]).sum()) for j in range(len(idx))]
            cuts.append(sign*(np.median(idx[np.array(errors)==min(errors)])-.5)/10)
        return np.median(cuts), np.ptp(cuts)

    (left,w1),(right,w2) = boundary(-1),boundary(1)
    return np.round([(left+right)/2,right-left,max(w1,w2)],3).tolist()


def lidar_check(fits):
    x,z,i = ground()
    return dict(groundPoints=len(x), arms={k:edges(k,fits[k],x,z,i) for k in stations})


def measure():
    rows = surveys()
    fits = {k:fit(v) for k,v in rows.items()}
    harvard = fit(rows["west"]+rows["east"])
    whitney = fit(rows["north"]+rows["south"])
    a,b,_ = harvard
    c,d,_ = whitney
    x = (c*b+d)/(1-c*a)
    center = [x,a*x+b]
    survey = json.loads(Path("src/road-survey.json").read_bytes())
    if [survey["wayIds"][k] for k in (553,716)]!=[9057597,9057943]:
        raise ValueError("Review source road IDs")
    # Keep the two Python package environments isolated.
    laser = json.loads(subprocess.check_output([
        ".cache/roof-scan/venv/bin/python","-IB",str(here),"--ground"],
        input=json.dumps(fits).encode()))
    ortho = json.loads(subprocess.check_output(["node",str(here.with_suffix(".mjs"))]))
    u,v = np.meshgrid(ortho["x"],ortho["z"])
    channel = np.array(ortho["contrast"]).reshape(u.shape)
    image = {k:edges(k,fits[k],u,v,channel) for k in stations}
    return dict(sections=rows, fits={k:np.round(v,8).tolist() for k,v in fits.items()},
                harvard=np.round(harvard,8).tolist(), whitney=np.round(whitney,8).tolist(),
                joint=np.round(center,4).tolist(), offsetFromGame=round(float(np.hypot(x-599,center[1]-1050.2)),4),
                lidar=laser,ortho=image)


if __name__=="__main__":
    if sys.argv[1:]==["--ground"]:
        print(json.dumps(lidar_check(json.load(sys.stdin))))
    else:
        result=measure()
        if sys.argv[1:]==["--report"]:
            print(json.dumps(result,indent=2))
        elif result!=packet["measurements"]:
            raise ValueError("Unexpected registration results. Inspect --report and verify source versions.")
        else:
            print("Whitney evidence. 28 sections, two 2025 tiles, 18 USGS blocks,",
                  result["lidar"]["groundPoints"],"ground points. Survey joint", result["joint"])
