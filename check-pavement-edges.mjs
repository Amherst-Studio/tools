// Inspect individual half-metre texel centers in the swept corridor of each
// way. Unlike the centerline probes this includes the outer part of a lane.
// Widths are the game's profiles and class defaults, not legal road limits.
import {readFileSync as read} from 'node:fs'
import {join} from 'node:path'
import {inflateSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {roadWidth,inside} from '../src/geo.js'
import {schoolFrame} from './school-sites.mjs'
import {divider574,check574} from './park/travel-width.mjs'
import {inspectWhitney} from './field/whitney/check-edges.mjs'
import {highDivider} from './school-drives.mjs'
const root=process.argv[2]||'Unity/Assets/StreamingAssets/Amherst'
const load=name=>read(join(root,name+'.bin'))
const index=JSON.parse(load('index')),pack=load('world')
const {roads}=JSON.parse(load('routes'))
const {profile}=JSON.parse(read(process.argv[3]||'Unity/Assets/Resources/RoadRules.json'))
assert.equal(roads.length,profile.length)
const cache=new Map()
function surface(x,z){
 const i=Math.floor(x/144),j=Math.floor(z/144),id=i+j*512
 assert(i>=-256&&i<256)
 if(!cache.has(id)){
   const tile=index[i+','+j]
   if(!tile)return -1
   const [start,n]=tile,buf=inflateSync(pack.subarray(start,start+n)),at=buf.readUInt32LE()+4
   assert(buf.length>=at+288*288*4)
   const cells=new Uint8Array(288*288)
   for(let p=0,k=at;p<cells.length;p++,k+=4){
     const r=buf[k],g=buf[k+1],b=buf[k+2]
     if(Math.abs(r-89)+Math.abs(g-86)+Math.abs(b-101)<39)continue
     // Keep mixed shoulder pixels in the report, separately from grass.
     const earth=g>r+8&&g>b+12
     // Antialiasing between #595665 asphalt and the #a9997c edge paint.
     // Only admit a partial blend on that color ramp, never full shoulder.
     const f=(r-89)/80
     const shoulder=f>0&&f<.6&&Math.abs(g-86-67*f)<4&&Math.abs(b-101-23*f)<4
     cells[p]=earth?2:shoulder?1:3
   }
   cache.set(id,cells)
 }
 return cache.get(id)[Math.floor((x-i*144)*2)+288*Math.floor((z-j*144)*2)]
}
const round=n=>+n.toFixed(3)
const high=schoolFrame('high'),middle=schoolFrame('middle')
const island=highDivider.flatMap(p=>high.world(...p))
function siteAt(id,x,z){
 if(id===574&&divider574(x,z))return '497 divider'
 if(id===2286&&inside(x,z,island))return 'high island'
 const [u,v]=middle.local(x,z)
 if(id===3596&&u>=0&&u<=90&&v>=1.6&&v<=4.8)return 'middle lawn'
 return null
}
const flags=[],outside=[],failures=[]
const whitney=inspectWhitney(root,index,pack)
let tested=0
const inset=Math.SQRT2*.25
for(const [id,[name,t,p]] of roads.entries()){
 const widths=profile[id][3],flag={id,name,blend:0,grass:0,peak:0}
 // Intersections can be tested by more than one way. Within a way, keep
 // only the largest inward distance for each non-asphalt pixel.
 const points=new Map()
 for(let j=2;j<p.length;j+=2){
   const x=p[j-2],z=p[j-1],u=p[j]-x,v=p[j+1]-z,d=Math.hypot(u,v)
   if(!d)continue
   const a=widths?widths[j/2-1]/2:roadWidth(t)/2,b=widths?widths[j/2]/2:roadWidth(t)/2
   const r=Math.max(a,b)
   // Sweep across the shorter dimension. A diagonal rural segment may
   // otherwise require scanning square kilometres of unrelated fields.
   const major=Math.abs(u)>Math.abs(v),start=major?x:z,end=major?x+u:z+v
   const reach=r*d/Math.abs(major?u:v)
   for(let i=Math.floor((Math.min(start,end)-r)*2)+.5;i<(Math.max(start,end)+r)*2;i++){
     const m=i*.5
     const n=major?z+(m-x)*v/u:x+(m-z)*u/v
     for(let k=Math.floor((n-reach)*2)+.5;k<(n+reach)*2;k++){
        const e=major?m:k*.5,s=major?k*.5:m
        const f=((e-x)*u+(s-z)*v)/(d*d)
        if(f<0||f>1)continue
        const offset=Math.abs((e-x)*v-(s-z)*u)/d,gap=a+f*(b-a)-offset
        if(gap<inset)continue
        const kind=surface(e,s)
        if(kind===-1){outside.push({id,e,s});continue}
        tested++
        if(!kind)continue
        const key=e+s*100000
        if(!points.has(key)||points.get(key).gap<gap)points.set(key,{kind,e,s,gap,offset})
     }
   }
 }
 for(const {kind,e,s,gap,offset}of points.values()){
    if(gap>flag.peak){flag.peak=gap;flag.at=[e,s]}
    if(kind===1){flag.blend++;continue}
    if(kind===3){failures.push({id,name,e,s,offset,kind});continue}
    flag.grass++
    if(whitney.classify(id,e,s,offset))continue
    const site=siteAt(id,e,s)
    if(!site||offset<(site==='high island'?3.5:site==='497 divider'?3.2:2.2))failures.push({id,name,e,s,offset})
    if(site){
       flag.site=site
       flag.clearance=Math.min(flag.clearance??Infinity,round(offset))
    }
 }
 if(points.size)flags.push({...flag,peak:round(flag.peak)})
}
const entrance574=check574(roads,surface)
const stats={entrance574,whitneySurvey:whitney.check(),ways:roads.length,tiles:cache.size,inset,segmentSamples:tested,outside,
  flags:flags.sort((a,b)=>b.peak-a.peak),unexpected:failures.length,examples:failures.slice(0,12)}
console.log(JSON.stringify(process.argv[2]?stats:{...stats,flags:flags.filter(t=>t.grass)},null,2))
assert.equal(failures.length,0,'Unexpected surface inside a route. Inspect the local overlay and source.')
assert(outside.length<=3,'Expanded road edges outside compiled tile coverage')
assert(flags.reduce((n,t)=>n+t.blend,0)<=12,'New mixed ground samples inside a road')

