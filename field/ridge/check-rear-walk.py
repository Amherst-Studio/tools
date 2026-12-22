"""Check both native rear traversals, the movement log and all 16 PNGs.

From the game root: python3 -B scripts/field/ridge/check-rear-walk.py output/ridge-final-climb
Optional --verify output/ridge-trial-climb compares the 454 control samples.
"""
import argparse
import csv
import hashlib
import json
import math
import os
from pathlib import Path
import subprocess

COUNTS = (7764, 7761)
VIEWS = (0, 34, 60, 98, 138, 170, 195, 225)
FIELDS = "start,frame,u,v,height,change,step,eyeHeight,arm,head,heel".split(",")
REAR = json.loads(Path("scripts/field/ridge/rear.json").read_bytes())
BASE = REAR["base"]
RUNS = {r["id"]: r for r in REAR["runs"]}
LEVELS = [(run["toe"]+(j+.5)*run["run"], BASE+t["h"])
          for run in RUNS.values() for j,t in enumerate(run["treads"])]
LEVELS += [(6.54, BASE+.83), (8.81, BASE+.70)]


def require(ok, reason):
    if not ok:
        raise SystemExit(reason)


def read(folder):
    with (folder/"ridge-rear.csv").open(newline="") as source:
        rows = csv.DictReader(source)
        require(rows.fieldnames == FIELDS, "Unexpected CSV columns")
        out = [[float(row[k]) for k in FIELDS] for row in rows]
    require(len(out) == 454 and all(math.isfinite(x) for line in out for x in line), "Expected 454 finite frames")
    return out


def terrain(rows):
    # Read actual graded terrain under the player and the 3.12 m chase eye.
    c,s = math.cos(REAR["yaw"]),math.sin(REAR["yaw"])
    xy = [(REAR["x"]+c*x-s*v,REAR["z"]+s*x+c*v) for start,_,u,v,*_ in rows
          for x in [u,u+(-3.12 if start==7764 else 3.12)]]
    code = """import {height} from './scripts/graded-height.mjs'
import {readFileSync} from 'node:fs'
console.log(JSON.stringify(JSON.parse(readFileSync(0,'utf8')).map(q=>height(...q))))"""
    return json.loads(subprocess.check_output(["node","--input-type=module","-e",code],
                                              input=json.dumps(xy).encode()))


def limit(x):
    return max(0,min(1,x))


def top(u, ground):
    # Integrate each rise around its measured nose. The first riser starts
    # at the interpolated game grade, which varies across and along the toe.
    if abs(u-REAR["split"]) < .0675:
        return BASE+.70+.13*(.5+(REAR["split"]-u)/.135)
    flight = RUNS[7764 if u<REAR["split"] else 7761]
    sign = 1 if flight["run"]>0 else -1
    y = ground
    for i,h in enumerate([t["h"] for t in flight["treads"]]+[flight["peak"]]):
        distance = sign*(u-flight["toe"]-i*flight["run"])
        y += (BASE+h-y)*limit(.5+distance/.135)
    return y


def validate(rows, heights):
    counts = []
    max_error = 0
    for j, start in enumerate(COUNTS):
        direction = 1 if start==7764 else -1
        x0 = .89 if direction==1 else 13.16
        reached = set()
        for i in range(227):
            at = j*227+i
            source,index,u,v,y,dy,move,eye,arm,head,heel = rows[at]
            name = f"{start} frame {i}"
            require((source,index)==(start,i) and abs(v+11.087)<.015 and
                    abs(u-x0-direction*i*1.63/30)<.012,name+" registration")
            prev = rows[at-1 if i else at]
            require(abs(move-(1.63/30 if i else 0))<.00035 and
                    abs(direction*(u-prev[2])-move)<.00003 and abs(v-prev[3])<.00004 and
                    abs(y-prev[4]-dy)<.00003 and abs(dy)<.086,name+" movement")
            g,back = heights[2*at:2*at+2]
            error = abs(y-top(u,g))
            max_error = max(error,max_error)
            require(error<.0015,name+f" contact error {error:.5f}")
            if i in (0,226):
                require(abs(y-g)<.0015,name+" missed ground beyond toe")
            for k,(center,level) in enumerate(LEVELS):
                if abs(u-center)<.030:
                    require(abs(y-level)<.002,name+f" cap {k}")
                    reached.add(k)
            # Independent camera envelope and actual 58 degree projection.
            b = u-direction*3.12
            f = limit((b-7.78)/.4)
            below = BASE+.83-.13*f*f*(3-2*f)-.86845*max(0,3.882-b)-.75752*max(0,b-9.577)
            foot = y+.009
            target = max(g+1.78,back+1.53,max(foot,below)+1.86)
            angle = math.atan2(foot+1.08-eye,arm)
            def view(rise):
                return .5+.5*math.tan(math.atan2(foot+rise-eye,arm)-angle)/math.tan(math.radians(29))
            require(abs(arm-3.12)<.001 and abs(eye-target)<.0015 and abs(eye-prev[7])<.087 and
                    .003<heel<head<.995 and abs(view(1.89)-head)<.0003 and
                    abs(view(0)-heel)<.0003, name+" chase camera")
        counts.append(len(reached))
    require(counts==[25,25],"Incomplete tread or deck coverage")
    return dict(samples=len(rows),levelsPerDirection=counts,peakStep=max(abs(r[5]) for r in rows),
                worstContactErrorMM=1000*max_error,armMin=min(r[8] for r in rows),
                headMax=max(r[9] for r in rows),heelMin=min(r[10] for r in rows))


# A camera can clear every hard collider and still be buried in a branch.
# This daylight route always starts with the same adult in a dark blue
# jacket and jeans. Project samples relative to head and heel at each pose.
# This is an obstruction alarm for this fixed wardrobe, not segmentation.
def visibility(folder):
    code = """import {createCanvas,loadImage} from '@napi-rs/canvas'
import fs from 'node:fs'
const dir=process.argv[1]
const results=[]
const ctx=createCanvas(1920,1080).getContext('2d')
const rows=fs.readFileSync(dir+'/ridge-rear.csv','utf8').trim().split('\\n').slice(1)
for(const key of rows){
 const [start,frame,,,,,,,,head,heel]=key.split(',').map(Number)
 if(![0,34,60,98,138,170,195,225].includes(frame))continue
 const f=dir+'/ridge-'+start+'-'+('00'+frame).slice(-3)+'.png'
 const img=await loadImage(f)
 ctx.drawImage(img,0,0)
 const h=(head-heel)*1080
 function zone(w,y,z){
 const p=ctx.getImageData(Math.round(960-w*h),Math.round((1-head)*1080+h*y),Math.round(2*w*h),Math.round(h*(z-y))).data
 let blue=0,green=0,dark=0
 for(let i=0;i<p.length;i+=4){
  const r=p[i],g=p[i+1],b=p[i+2]
  if(r<100&&b>r+2&&b>=g+1&&b<114)blue++
  if(g>=r+3&&g>=b+3)green++
  if(r<44&&g<44&&b<48)dark++
 }
 return [blue,green,dark].map(k=>Math.round(k*4000/p.length)/10)
 }
 const hair=zone(.021,.113,.161),coat=zone(.065,.25,.53),denim=zone(.098,.62,.74)
 results.push([start,frame,hair[2],hair[1],coat[0],coat[1],denim[0]])
}
console.log(JSON.stringify(results))
"""
    samples = json.loads(subprocess.check_output(["node","--input-type=module","-e",code,str(folder)]))
    require(len(samples)==16,"Incomplete avatar capture sample")
    failed = [(start,i) for start,i,hair,green,coat,leaf,denim in samples
              if hair<50 or green>10 or coat<90 or leaf>5 or denim<60]
    require(not failed,f"Inspect obstructed avatar(s): {failed}")
    return min(s[4] for s in samples)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder",type=Path)
    parser.add_argument("--verify",type=Path)
    args = parser.parse_args()
    folder = args.folder
    rows = read(folder)
    report = validate(rows,terrain(rows))
    log = (folder/"run.txt").read_text()
    require(" Metal 1920x1080 offscreen=True" in log and "AMHERST failed" not in log and
            "AMHERST Ridge climb passed shots=16 samples=454 treads=46" in log, "Missing native pass")
    expected = {f"ridge-{source}-{i:03}.png" for i in VIEWS for source in COUNTS}
    require({p.name for p in folder.glob("ridge-*.png")}==expected,"Unexpected capture list")
    hashes = {hashlib.sha256((folder/k).read_bytes()).digest() for k in expected}
    require(len(hashes)==16,"Duplicate captures")
    subprocess.run(["node","scripts/check-captures.mjs",os.path.relpath(folder,"output")],
                   check=True,stdout=subprocess.DEVNULL)
    report["captures"] = len(hashes)
    report["minimumBlueJacketPct"] = visibility(folder)
    if args.verify:
        require(not args.verify.samefile(folder),"Use a different control")
        control = read(args.verify)
        require(all(abs(a-b)<.0001 for r,s in zip(rows,control) for a,b in zip(r,s)),
                "Movement or camera changed relative to control")
        report["compared"] = str(args.verify)
    print(json.dumps(report,indent=2))


if __name__ == "__main__":
    main()
