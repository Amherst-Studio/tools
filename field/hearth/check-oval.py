"""Replay the local surveys and, optionally, verify the modeled planting. Run from repo root."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import warnings

import numpy as np

sys.path.insert(0, 'scripts')
from amherst_2009 import read, s

args = argparse.ArgumentParser(description=__doc__)
args.add_argument('--before', type=Path, help='Equivalent frozen project root')
args.add_argument('--garden', type=Path, help='Check unbaked garden.mjs geometry')
args.add_argument('--assets', type=Path, help='Verify garden.mjs against this Unity/Assets directory')
args.add_argument('--neighbors', type=Path, help='Check garden source against an unbaked Resources folder')
opt = args.parse_args()
packet = json.loads(Path(__file__).with_name('oval-evidence.json').read_text())
before = opt.before or Path(packet['snapshot'])
source = packet['source']
center = packet['proposal']['xz']
radius = packet['proposal']['radiusMax']
assert center == [670.94, -1024.56] and radius == .80
if not __debug__:
    raise RuntimeError('Run without -O')


def compare(actual, expected, field):
    if actual != expected:
        raise ValueError(f'{field} changed, found {actual}, expected {expected}')


def digest(p):
    h = hashlib.sha256()
    with p.open('rb') as fp:
        for block in iter(lambda: fp.read(4*1024*1024), b''):
            h.update(block)
    return h.hexdigest()


for name, sha in source['inputSHA256'].items():
    path = Path(name)
    compare(digest(before/path if name.startswith('Unity/') else path), sha, name)
resources = before/'Unity/Assets/Resources'
grade = before/'Unity/Assets/StreamingAssets/Amherst/grading.bin'


def node(js, *params):
    return subprocess.check_output(['node', '--input-type=module', '-e', js, *map(str, params)],
                                   env={**os.environ, 'AMHERST_GRADE_INPUT': str(grade)})


# The tile is read in memory. Sample ranges in the report are inclusive, zero-based.
photo = json.loads(node("""
// Inspect local MassGIS tiles without altering or exporting pixels.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {height} from './scripts/graded-height.mjs'
const decimal=v=>Number(v.toFixed(4))
const [x,z]=process.argv.slice(1).map(Number)
const I=(x/82350-72.515+180)/360*524288
const J=(1-Math.asinh(Math.tan((42.39-z/111090)*Math.PI/180))/Math.PI)*262144
const i=Math.floor(I),j=Math.floor(J)
const path='.cache/road-survey/'+i+'-'+j+'.jpg'
const tile=readFileSync(path)
const c=createCanvas(256,256).getContext('2d')
c.drawImage(await loadImage(tile),0,0)
const im=c.getImageData(0,0,256,256).data
const stats=(x1,y1,x2,y2)=>{
 let sum=0,n=0
 for(let b=y1;b<=y2;b++)for(let a=x1;a<=x2;a++){
   const k=(b*256+a)*4
   sum+=.2126*im[k]+.7152*im[k+1]+.0722*im[k+2]
   n++
 }
 return decimal(sum/n)
}
const src={xz:[x,z],gameY:decimal(height(x,z)),path,
 url:'https://tiles.arcgis.com/tiles/hGdibHYSPO59RG1h/arcgis/rest/services/Massachusetts_Aerial_Imagery_2025/MapServer/tile/19/'+j+'/'+i,
 sha256:createHash('sha256').update(tile).digest('hex'),pixelCenterXY:[decimal((I-i)*256-.5),decimal((J-j)*256-.5)]}
if(i===156548&&j===193839)src.meanWeightedRGB={
 '59..65 x 196..204 central patch':stats(59,196,65,204),
 '48..53 x 196..204 adjacent turf':stats(48,196,53,204),
 '73..78 x 196..204 pavement':stats(73,196,78,204)}
console.log(JSON.stringify(src))
""", *center))
compare(photo, source['ortho'], 'MassGIS registration and slope anchor')

# Restrict the mmap before converting to doubles. Select unclassified returns
# using the 6 m terrain raster first, then measure against the local lidar fit.
project = json.loads(Path('src/loop-roofs.json').read_text())['project']
lidar = Path('.cache/roof-scan')/project/'orchard.npy'
assert str(lidar) in source['inputSHA256']
cloud = np.load(lidar, mmap_mode='r')
X, Z = packet['window']['center']
x, z = cloud[:, :2].T
x, z, y, category, last = cloud[(abs(x-X)<4) & (abs(z-Z)<4)].astype('f8').T
terrain = np.memmap('native/data/survey.bin', dtype='<i2', mode='r', shape=(3900, 5500))
u, v = (x+10800)/6, (z+9300)/6
i, j = u.astype(int), v.astype(int)
u -= i
v -= j
coarse = y - .05*((terrain[j,i]*(1-u)+terrain[j,i+1]*u)*(1-v)
                  + (terrain[j+1,i]*(1-u)+terrain[j+1,i+1]*u)*v)
dist = np.hypot(x-X,z-Z)
ground = (dist<3) & (category==2)
A = np.column_stack([x-X,z-Z,np.ones(len(x))])
plane = np.linalg.lstsq(A[ground], y[ground], rcond=None)[0]
H = y - A@plane
samples = (dist<1.6) & (category==1) & (coarse>.31) & (coarse<3)
assert all(last[samples] == 1)
pts = np.column_stack([x[samples],z[samples],H[samples]])
pts = pts[pts[:,2].argsort()]
high = pts[pts[:,2]>.75]


def rounded(a):
    return np.asarray(a).round(4).tolist()


compare(dict(center=[X,Z], radius=1.6, groundRadius=3, groundCount=int(ground.sum()),
             groundPlaneXYZ=rounded(plane), groundRMS=rounded(np.mean(H[ground]**2)**.5)),
        packet['window'], 'lidar ground fit')
compare(dict(samplesXZlocalH=rounded(pts), p94=rounded(np.percentile(pts[:,2],94)),
             medianXZ=rounded(np.median(pts[:,:2],0)), upperCount=len(high),
             upperMeanXZ=rounded(np.mean(high[:,:2],0))), packet['laser'], 'lidar cluster')
assert np.linalg.norm(high[:,:2].mean(axis=0)-center) < .24
assert abs(np.percentile(pts[:,2],94) - packet['proposal']['height']) < .01

# Town geometry and the closest projected triangles before the new planting.
warnings.filterwarnings('ignore', message='organizePolygons.*')
point = s.Point(*center)
clear = packet['clearanceMeters']
for layer, ref in clear['town'].items():
    rows = read(layer, (596,-990,722,-1078))
    compare(min([round(point.distance(p),3),i,t] for i,t,p in rows), ref, layer)
plants = json.loads((resources/'LoopPlants.json').read_text())['plantings']
compare(round(min(point.distance(s.Point(x,z)) for _,x,_,z,*_ in plants),3),
        clear['nearestPlant'], 'existing plant origins')


def cherry(folder):
    raw = (folder/'Cherry.bytes').read_bytes()
    offset = 4 + 8*int.from_bytes(raw[:4], 'little')
    return np.frombuffer(raw, dtype='<f4', offset=offset).reshape(2,-1,3,3)


def nearby(mesh):
    shape = mesh[0][:,:,[0,2]].astype(float)
    mask = np.all((shape.max(1)>np.subtract(center,14)) & (shape.min(1)<np.add(center,14)),axis=1)
    return s.distance(point, s.polygons(shape[mask])), mesh[1][mask,0,0]


gap, tag = nearby(cherry(resources))
groups = dict(all=tag==tag, walk=tag==-17, drive=tag==-2, mulch=tag==-27, roof=tag==-10, untextured=tag>=0)
compare({k:rounded(gap[t].min()) for k,t in groups.items()}, clear['packedCherry'], 'original triangle gaps')
compare(rounded(gap.min()-radius), packet['proposal']['minimumPackedMargin'], 'original margin')
print(f'PASS surveys, {len(pts)} returns and {ground.sum()} ground controls, {gap.min()-radius:.3f} m original margin')

# Optional production check, with the same measured plane and fixed XZ target.
if opt.garden or opt.assets or opt.neighbors:
    garden = opt.garden or Path(__file__).with_name('garden.mjs')
    cooked = node("""
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {Model} from './src/models.js'
const {garden} = await import(pathToFileURL(resolve(process.argv[1])))
import {height} from './scripts/graded-height.mjs'
const m = new Model(), rod = m.rod.bind(m)
let stems = 0
m.rod = (foot, tip, radius, ...rest) => {
    if (radius === .022) {
        const [x,y,z] = m.point(...foot)
        const depth = height(x,z)-y
        if (depth < .05 || depth > .10) throw Error('Stem detached or buried')
        stems++
    }
    rod(foot, tip, radius, ...rest)
}
garden(m)
if (stems !== 31) throw Error('Recheck the individual stem bases')
if (!m.pos.length || m.pos.length !== m.col.length) throw Error('Expected garden triangles')
process.stdout.write(Buffer.from(new Float32Array(m.pos.concat(m.col)).buffer))
""", garden)
    model = np.frombuffer(cooked, dtype='<f4').reshape(2,-1,3,3)
    vertices = model[0].reshape(-1,3).astype(float)
    r = np.linalg.norm(vertices[:,[0,2]]-center, axis=1)
    h = vertices[:,1]-photo['gameY']
    assert np.isfinite(model).all() and r.max() <= radius+.0001, 'Plant escaped surveyed footprint'
    assert abs(h.max()-packet['proposal']['height']) <= .0301, 'Expected height near 1.15 m'
    assert h.min() < 0 and r[h<0].min() < .15, 'No ground contact near measured anchor'
    print(f'PASS garden, {len(model[0])} faces, radius {r.max():.4f} m, height {h.max():.4f} m')
    if opt.assets or opt.neighbors:
        folder = opt.assets/'Resources' if opt.assets else opt.neighbors
        margin = nearby(cherry(folder))[0].min()-radius
        assert margin > 0, 'Current Cherry geometry touches the planting envelope'
        print(f'PASS current Cherry margin {margin:.3f} m')
        current = folder/'LoopPlants.json'
        old = json.loads((resources/'LoopPlants.json').read_text())
        new = json.loads(current.read_text())
        for k in ['crowns', 'orchard']:
            compare(new[k], old[k], f'unchanged {k} array')
        # Four brush placements beside the walk changed with the approach.
        # Use a conservative footprint, including every transparent card corner.
        hulls = json.loads(node("""
import {readFileSync} from 'node:fs'
import {local} from './scripts/wildwood/brush.mjs'
const {plantings} = JSON.parse(readFileSync(process.argv[1]))
console.log(JSON.stringify(plantings.filter(([k]) => k>=6 && k<=8)
    .map(([k,x,y,z,a,w,h,d]) => local([k,x,z,a,w,h,d,y]).map(row => row.slice(0,2)))))
""", current))
        brushes = s.convex_hull(s.multipoints(hulls))
        footprint = s.MultiPoint(vertices[:,[0,2]]).convex_hull
        gap = s.distance(footprint, brushes).min()
        assert gap > .001, f'Brush envelopes touch, gap {gap:.4f} m'
        print(f'PASS orchard order, crowns and {gap:.3f} m between plant and closest brush hull')

    if opt.assets:
        data = (folder/'Hearth.bytes').read_bytes()
        compare(data[:4], b'HRT1', 'Hearth format')
        offset = 4
        sections = {}
        for name in ('wall', 'wood', 'plant', 'turf'):
            n = int.from_bytes(data[offset:offset+4], 'little')
            offset += 4
            assert n > 0 and offset+n <= len(data), f'Invalid {name} section'
            sections[name] = data[offset:offset+n]
            offset += n
        compare(offset, len(data), 'Hearth length')
        assert sections['plant'] == cooked, 'Plant XYZ or colour differs from garden.mjs'
        wood = np.frombuffer(sections['wood'], dtype='<f4').reshape(2,-1,3,3)
        gap = nearby(wood)[0].min()-radius
        assert gap > 0, 'Wood details touch the planting envelope'
        print(f'PASS HRT1 plant block, {gap:.3f} m margin to wood details')
