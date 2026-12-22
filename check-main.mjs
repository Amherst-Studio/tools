// Read terrain, stall bodies, walks, packed triangles and gameplay
// paths independently. Do not import the corridor layout to predict it.
import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import assert from 'node:assert/strict'
import records from '../src/town-records.json' with {type:'json'}
import {inside} from '../src/geo.js'
import {height} from './graded-height.mjs'
const dir='Unity/Assets/StreamingAssets/Amherst/',diagnostic=process.argv.includes('--diagnose')
const before=process.argv.includes('--old')
const root=before?'.cache/main/old/':dir
const index=JSON.parse(read(root+'index.bin')),world=read(root+'world.bin')
const rules=JSON.parse(read((before?root:'Unity/Assets/Resources/')+'RoadRules.json'))
const paint=read(root+'paint.bin')
const cars=[],trees=[],walks=new Map(),white=new Map(),yellow=new Map()
const key=(x,z)=>Math.floor(x/4)*8192+Math.floor(z/4)
function add(m,t){
 const X=[t[0],t[2],t[4]],Z=[t[1],t[3],t[5]]
 for(let i=Math.floor(Math.min(...X)/4);i<=Math.floor(Math.max(...X)/4);i++)
 for(let j=Math.floor(Math.min(...Z)/4);j<=Math.floor(Math.max(...Z)/4);j++){
   const k=i*8192+j
   if(!m.has(k))m.set(k,[])
   m.get(k).push(t)
 }
}
const cover=(m,x,z)=>m.get(key(x,z))?.some(t=>inside(x,z,t))||false
for(let i=-3;i<=-2;i++)for(let j=10;j<=11;j++){
 const [p,n]=index[i+','+j],raw=inflateSync(world.subarray(p,p+n)),at=raw.readUInt32LE()+4
 for(const [id,x,,z,a,u,,v] of JSON.parse(raw.subarray(4,at))[0]){
    if(x< -405||x> -145||z>1614||z<1558)continue
    if(id>=44&&id<50)cars.push({x,z,u,v:(id===47?2.53:2.43)*v,c:Math.cos(a),s:Math.sin(a)})
    if(id>=8&&id<=20)trees.push({x,z})
 }
 const f=raw.subarray(at+4*288*288),l=f.length/2
 for(let a=0;a<l;a+=36){
    const tag=f.readFloatLE(a+l)
    if(![-6,-17,-18,-19,-28,-30].includes(tag))continue
    const x=f.readFloatLE(a),z=f.readFloatLE(a+8)
    if(x< -407||x> -139||z<1553||z>1610)continue
    add(walks,[x,z,f.readFloatLE(a+12),f.readFloatLE(a+20),f.readFloatLE(a+24),f.readFloatLE(a+32)])
 }
 const [,,start,size]=rules.index.find(([a,b])=>a===i&&b===j)
 for(let p=start;p<start+size;p+=13){
    if(paint[p]>1)continue
    const t=[]
    for(let k=p+1;k<p+13;k+=4)t.push(i*144-4+paint.readUInt16LE(k)/400,j*144-4+paint.readUInt16LE(k+2)/400)
    if(t[0]< -405||t[0]> -140||t[1]<1557||t[1]>1607)continue
    add(paint[p]?yellow:white,t)
 }
}
const projected=({u,v,s,c},a,b)=>u*Math.abs(a*c+b*s)+v*Math.abs(b*c-a*s)
function distance(a,b){
 const axis=(u,v)=>Math.abs((a.x-b.x)*u+(a.z-b.z)*v)-projected(a,u,v)-projected(b,u,v)
 return Math.max(axis(a.c,a.s),axis(-a.s,a.c),axis(b.c,b.s),axis(-b.s,b.c))
}
function corners(a){
 const out=[]
 for(let u of [-a.u,0,a.u])for(let v of [-a.v,0,a.v])
   out.push([a.x+a.c*u+a.s*v,a.z+a.s*u-a.c*v])
 return out
}
const slots=records.parking.filter(([,x,z])=>x> -321&&x< -165&&z>=1565&&z<1595)
const parked=cars.filter(c=>slots.some(([,x,z])=>Math.hypot(x-c.x,z-c.z)<2.4))
const report={town:slots.length,centersOnSidewalk:slots.filter(([,x,z])=>cover(walks,x,z)).map(p=>p[0]),
 cars:parked.length,bodyOnWalk:[],trunkConflicts:[],closest:999,
 separators:[[-380,1590.31],[-373,1590.13],[-365,1589.85],[-356,1589.54]].map(([x,z])=>cover(white,x,z)),
 arrows:[[-373.99,1591.63],[-359,1591.17],[-375.28,1592.29],[-360.24,1591.84]].map(([x,z])=>cover(white,x,z)),
 lidClear:Array.from({length:33},(_,k)=>k/16*Math.PI).every(angle=>!cover(white,-377.13+.4*Math.cos(angle),1591.72+.4*Math.sin(angle)))&&!cover(white,-377.13,1591.72),
 crosses:[[-259.1,1577.2],[-256.6,1577.1],[-163.66,1574.11],[-161.44,1574.16]].map(([x,z])=>Array.from({length:41},(_,k)=>cover(white,x,z-1+k/20)).some(Boolean))}
for(let a of parked){
 for(let t of trees)if(Math.hypot(a.x-t.x,a.z-t.z)<5&&distance(a,{...t,c:1,s:0,u:.25,v:.25})<0)report.trunkConflicts.push([a.x,t.x])
 for(let b of cars)if(a!==b)report.closest=Math.min(report.closest,distance(a,b))
 for(let [x,z] of corners(a))if(cover(walks,x,z))report.bodyOnWalk.push([a.x,x,z].map(v=>+v.toFixed(3)))
}
if(!parked.length)report.closest=null
const folder='output/main-study/'
mkdirSync(folder,{recursive:true})
if(!before){
 assert.equal(rules.mainGuide.length,247)
 let maxBend=0
 for(let k=1;k<246;k++){
   for(let i=1;i<=3;i++)maxBend=Math.max(maxBend,Math.abs(rules.mainGuide[k-1][i]+rules.mainGuide[k+1][i]-2*rules.mainGuide[k][i]))
 }
 report.maxBend=maxBend
 const positions=[]
 for(let x=-380;x<=-165;x+=.25){
    let z=[]
    for(let a=1568;a<1599;a+=.021)if(cover(yellow,x,a))z.push(a)
    if(z.length)positions.push([x,(z[0]+z.at(-1))/2])
 }
 report.centerSamples=positions.length
 // Vertical curvature at the same 3 m spacing for both painted lanes.
 const differences=[]
 for(let k=1;k<=2;k++){
    const h=rules.mainGuide.map(([x,a,b])=>height(x,k===1?a:b))
    for(let i=15;i<h.length-6;i++)differences.push(Math.abs(h[i-3]+h[i+3]-2*h[i])*100/3)
 }
 differences.sort((a,b)=>a-b)
 report.gradeChange={count:differences.length,p95:differences[Math.floor(.95*differences.length)],max:differences.at(-1)}
}
console.log(JSON.stringify(report))
write(folder+(before?'before':'street')+'.json',JSON.stringify(report,null,2)+'\n')
if(!diagnostic&&!before){
 assert.equal(report.town,34)
 assert.equal(report.cars,26)
 assert.equal(report.bodyOnWalk.length+report.trunkConflicts.length,0)
 assert(report.closest>.2)
 assert(report.centersOnSidewalk.length===0)
 assert(report.separators.every(Boolean)&&report.arrows.every(Boolean)&&report.lidClear)
 assert(report.crosses.every(Boolean)&&report.centerSamples>830)
 assert(report.gradeChange.count===452&&report.gradeChange.p95<.45&&report.gradeChange.max<.85)
}
const run=process.argv.find(s=>s.startsWith('--run='))?.slice(6)
if(run){
 assert(/^[a-z0-9-]+$/.test(run))
 const path=read('output/'+run+'/lanes.csv','utf8').trim().split(/\r?\n/).slice(1)
 const traces={}
 for(const row of path){
   const [i,j,x,z,yaw,y]=row.split(',').map(Number)
   const id=i+'-'+j
   const rec=traces[id]??={count:0,walk:0,gap:null}
   if(x< -382||x> -170||z<1566||z>1598)continue
   assert(Math.abs(y-height(x,z))<.001)
   rec.count++
   const a={x:x+.075*Math.sin(yaw),z:z-.075*Math.cos(yaw),s:Math.sin(yaw),c:Math.cos(yaw),u:.99,v:2.045}
   if(Math.abs(x+371)<.065)rec.west=z
   for(let b of cars)if(Math.abs(b.x-x)<9){
      const gap=distance(a,b)
      if(rec.gap===null||gap<rec.gap){rec.gap=gap;rec.point=[x,z,b.x,b.z]}
   }
   if(corners(a).some(([a,b])=>cover(walks,a,b))){
      rec.walk++;rec.first??=[x,z]
   }
 }
 const seen=Object.values(traces).filter(o=>o.count)
 console.log(Object.entries(traces).filter(([,o])=>o.count).map(([k,o])=>[k,o.count,o.walk,o.gap?.toFixed(2),o.west,o.first?.join('/')].join(' ')).join('\n'))
 write(folder+'/routes.json',JSON.stringify(traces,null,2)+'\n')
 if(!diagnostic){
   assert(Object.keys(traces).length===16&&seen.length===10)
   assert(seen.every(o=>Number.isFinite(o.gap)&&o.gap>.2&&!o.walk))
   const gap=traces['0-2'].west-traces['0-3'].west
   assert(traces['0-2'].west>1591&&traces['0-3'].west<1589.8&&gap>3&&gap<3.5)
 }
}
