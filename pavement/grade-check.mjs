// Run from the project root. Verify the actual Cherry sidewalk cut against
// the unmodified grading patches. No reference bake or editor is required.
import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {dirname,join} from 'node:path'
import {terrain} from '../../scripts/terrain.mjs'
import {baseHeight,height} from '../../scripts/graded-height.mjs'

const assets='Unity/Assets/StreamingAssets/Amherst/'
const source=process.env.AMHERST_GRADE_INPUT||assets+'grading.bin'
const json=file=>JSON.parse(read(file,'utf8'))
const {vertices}=json(join(dirname(source),'overpasses.bin'))
const cuts=[[645,-1050,-50],[645,-1047,-274],[648,-1044,-276],
            [651,-1041,-300],[654,-1038,-246]]
const key=(x,z)=>(x+10800)/3+11000*((z+9300)/3)
const ids=new Set(cuts.map(([x,z])=>key(x,z))),actual=new Map()
for(let i=0;i<vertices.length;i+=2)if(ids.has(vertices[i])){
  assert(!actual.has(vertices[i]),'duplicate sidewalk override '+vertices[i])
  actual.set(vertices[i],vertices[i+1])
}
// The file holds absolute millimetres. Unity instead applies a signed short
// relative to the interpolated survey. Reproduce Survey and RoundToInt with
// float32 intermediates, including the half-millimetre node at (645,-1047).
const f=Math.fround
const even=n=>Math.abs(n%1)===.5?Math.round(n/2)*2:Math.round(n)
for(const [x,z,delta] of cuts){
  const id=key(x,z),mm=actual.get(id),ground=terrain(x,z)
  const before=Math.round((baseHeight(x,z)-ground)*1000)
  assert.equal(mm,Math.round(baseHeight(x,z)*1000)+delta,'absolute mm '+id)
  const survey=f(f(f((ground+95)*20)*f(.05))-95)
  const after=even(f(mm-f(survey*1000)))
  assert(after>=-32768&&after<=32767,'signed short overflow '+id)
  assert.equal(after-before,delta,'Unity signed delta '+id)
  assert(Math.abs(1000*(height(x,z)-baseHeight(x,z))-delta)<.00001,'drape delta '+id)
}

// Reconstruct the pre-cut surface. Only the five nodes revert to grading.bin.
// Keep all the existing road vertical curves on the other nodes.
function prior(x,z){
  const a=3*Math.floor(x/3),b=3*Math.floor(z/3),u=(x-a)/3,v=(z-b)/3
  const at=(p,q)=>ids.has(key(p,q))?baseHeight(p,q):height(p,q)
  return u+v<=1?at(a,b)*(1-u-v)+at(a+3,b)*u+at(a,b+3)*v:
      at(a+3,b+3)*(u+v-1)+at(a+3,b)*(1-v)+at(a,b+3)*(1-u)
}
const [,ring]=json('src/lane-fronts.json').walks.find(([id])=>id===2434)
const high=ring[5],low=ring[46]
assert.deepEqual([high,low],[[646.948,-1048.257],[648.121,-1049.181]])
const span=Math.hypot(high[0]-low[0],high[1]-low[1])
const drops=[prior,height].map(y=>(y(...high)-y(...low))*1000)
assert(Math.abs(drops[0]-248.903)<.01&&Math.abs(drops[1]-152.820)<.01,
  'review SWALK 2434 station 5 drop (mm) '+drops)

// A node affects six triangles. Check the whole hexagon against every
// centerline segment, not just the altered node or sampled cross sections.
const sub=([x,z],[a,b])=>[x-a,z-b]
const cross=([x,z],[a,b])=>x*b-z*a
function pointSegment(p,a,b){
  const [x,z]=sub(p,a),[u,v]=sub(b,a)
  const t=Math.max(0,Math.min(1,(x*u+z*v)/(u*u+v*v||1)))
  return Math.hypot(x-t*u,z-t*v)
}
function gap(a,b,c,d){
  const u=sub(b,a),v=sub(d,c),w=sub(c,a),den=cross(u,v)
  if(den){
    const t=cross(w,v)/den,s=cross(w,u)/den
    if(t>=0&&t<=1&&s>=0&&s<=1)return 0
  }
  return Math.min(pointSegment(a,c,d),pointSegment(b,c,d),pointSegment(c,a,b),pointSegment(d,a,b))
}
const widths=json('src/town-records.json').widths.filter(r=>r[1]==='CHERRY LN')
assert(widths.length&&widths.every(r=>r[2]===24),'review municipal Cherry width')
const half=widths[0][2]*.3048/2,curb=half+.010+.312
const [name,,line]=json(assets+'routes.bin').roads[717]
assert.equal(name,'Cherry Lane')
const start=line.findIndex((x,i)=>!(i%2)&&x===649.7&&line[i+1]===-1088.3)
assert(start>=0,'missing Cherry loop')
const supports=cuts.map(([x,z])=>[[-3,0],[0,-3],[3,-3],[3,0],[0,3],[-3,3]]
  .map(([u,v])=>[x+u,z+v]))
let minimum=Infinity,probes=0,peak=0
for(let i=start;i<line.length-2;i+=2){
  const a=line.slice(i,i+2),b=line.slice(i+2,i+4),[u,v]=sub(b,a),len=Math.hypot(u,v)
  assert(len>0)
  for(const hull of supports)for(let j=0;j<6;j++)
    minimum=Math.min(minimum,gap(a,b,hull[j],hull[(j+1)%6]))
  for(let t=0;t<=100;t++)for(let r=-40;r<=40;r++){
    const x=a[0]+t*.01*u-r*.1*v/len,z=a[1]+t*.01*v+r*.1*u/len
    peak=Math.max(peak,Math.abs(height(x,z)-prior(x,z))*1000)
    probes++
  }
}
assert(minimum-curb>.149,'review curb clearance (m) '+(minimum-curb))
assert(probes>300000&&peak<.00001,'road or curb height changed (mm) '+peak)
console.log({sidewalk:2434,signedChangesMm:cuts.map(r=>r[2]),station5DropMm:drops,
  station5Percent:drops.map(y=>y/(10*span)),curbClearanceM:minimum-curb,roadProbes:probes,peakRoadChangeMm:peak})
