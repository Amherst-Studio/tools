// Standalone readback of road, crossings, footways and driveway entrances.
// Optional arguments name a recorded drive and the installed Mac player.
import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {strict as assert} from 'node:assert'
import raw from '../src/map.json' with {type:'json'}
import fit from '../src/chestnut-registration.json' with {type:'json'}
import fronts from '../src/chestnut-fronts.json' with {type:'json'}
import rules from '../Unity/Assets/Resources/RoadRules.json' with {type:'json'}
import {line,round,stats,angle,profile} from './road-samples.mjs'
import {inside} from '../src/geo.js'
import {height} from './graded-height.mjs'
import {terrain} from './terrain.mjs'
const key=process.argv[2],app=process.argv[3]==='--player'
if(key&&!/^[a-z0-9-]+$/.test(key))throw Error('Use an output folder name')
const base=(app?'Amherst.app/Contents/Resources/Data/':'Unity/Assets/')+'StreamingAssets/Amherst/'
const path=key?'output/'+key+'/':'output/chestnut-study/'
mkdirSync(path,{recursive:true})
const json=name=>JSON.parse(read(base+name+'.bin'))
const {roads,nodes,stops}=json('routes'),index=json('index'),world=read(base+'world.bin')
const old=line(raw.roads.filter(q=>q[1]>=0)[857][2]),road=line(roads[857][2])
const measured=fit.withheld.map(([s,r])=>{
 const [x,z]=old.at(s),[a,b]=old.at(s-5),[c,d]=old.at(s+5),scale=r/Math.hypot(c-a,d-b)
 const pos=[x+(b-d)*scale,z+(c-a)*scale]
 return {s,before:old.locate(...pos).d,after:road.locate(...pos).d}
})
const before=stats(measured.map(m=>m.before)),after=stats(measured.map(m=>m.after))
assert.equal(measured.length,114)
assert(after.median<.13&&after.p95<.42&&after.max<1.12)
// Historical pavement flags use their own stationing. Group the withheld
// photo observations by the corresponding intervals on the original line.
const intervals=[[91.5,151.5],[205.5,250.5],[415.5,586.5]].map(([start,end])=>{
 const points=measured.filter(q=>q.s>=start&&q.s<=end)
 assert(points.length>0)
 return {start,end,count:points.length,before:stats(points.map(q=>q.before)),after:stats(points.map(q=>q.after))}
})
const largest=measured.reduce((a,b)=>a.after>b.after?a:b)
const residual={originalStation:largest.s,offset:round(largest.after)}
function kink(road){
 const arcs=road.parts.filter(q=>q.s>642&&q.s<809)
 return round(Math.max(...arcs.slice(1).map(({u,v},i)=>angle([u,v],[arcs[i].u,arcs[i].v]))))
}
const bend=[kink(old),kink(road)]
assert(bend[1]<4.8)
for(const [x,z,n]of [[-115.443,714.822,4],[109.149,745.831,3],[337,775.5,4]]){
 const node=nodes.find(a=>a[0]===x&&a[1]===z)
 assert.equal(node?.length,n+2)
}
assert.equal(rules.profile[857][3].length,road.parts.length+1)
assert(rules.profile[857][3].every(a=>a>=6.7055&&a<=7.0105))
const walk=[],drive=[],poles=[],parking=[],tiles=new Map(),paint=read(base+'paint.bin')
let maxHeight=0
for(const [k,[offset,n]]of Object.entries(index)){
 const [i,j]=k.split(',').map(Number)
 if(i< -2||i>3||j<4||j>6)continue
 const buf=inflateSync(world.subarray(offset,offset+n)),start=4+buf.readUInt32LE()
 tiles.set(k,buf.subarray(start,start+288*288*4))
 const [items,boxes]=JSON.parse(buf.subarray(4,start))
 for(const [x,z,w,d]of boxes)if(w===.338&&d===.338&&road.locate(x,z).d<9)poles.push([x,z])
 for(const [id,x,,z,yaw]of items)if(id>=44&&id<=49&&Math.abs(road.locate(x,z).d-11)<.13)parking.push([x,z,yaw])
 const mesh=buf.subarray(start+288*288*4),half=mesh.length/2
 for(let o=0;o<half;o+=36){
    const slot=mesh.readFloatLE(o+half)
    if(![-28,-2,-3,-27,-6,-17].includes(slot))continue
    const triangle=[]
    for(let k=o;k<o+36;k+=12)triangle.push(mesh.readFloatLE(k),mesh.readFloatLE(k+8))
    const [x,z,u,v,a,b]=triangle
    if(road.locate(x,z).d>25)continue
    if(slot===-28){
       const t=(mesh.readFloatLE(o+4)+mesh.readFloatLE(o+16)+mesh.readFloatLE(o+28))/3
       const h=t-height((x+u+a)/3,(z+v+b)/3)
       assert(h>.019&&h<.138,'walk clearance '+h)
       maxHeight=Math.max(maxHeight,Math.abs(h))
    }
    ;([-28,-6,-17].includes(slot)?walk:drive).push(triangle)
 }
}
function hit(tris,x,z){return tris.some(t=>Math.abs(t[0]-x)<8&&Math.abs(t[1]-z)<8&&inside(x,z,t))}
function paved(x,z){
 const i=Math.floor(x/144),j=Math.floor(z/144),buf=tiles.get(i+','+j)
 if(!buf)return false
 const at=4*(Math.floor((x-i*144)*2)+288*Math.floor((z-j*144)*2))
 return Math.abs(buf[at]-89)+Math.abs(buf[at+1]-86)+Math.abs(buf[at+2]-101)<39
}
// Test the finished texture right out to the measured edge, beyond the car.
// Allow 4 cm for the antialiased pixel mixture at the boundary.
const widths=rules.profile[857][3],checked=new Set(),lost=[]
for (let k=0;k<road.parts.length;k++) {
 const {a,b,d,u,v}=road.parts[k]
 for(let x=Math.floor(Math.min(a.x,b.x)-4)+.25;x<Math.max(a.x,b.x)+4;x+=.5)
 for(let z=Math.floor(Math.min(a.z,b.z)-4)+.25;z<Math.max(a.z,b.z)+4;z+=.5){
   const along=Math.max(0,Math.min(d,(x-a.x)*u+(z-a.z)*v))
   const w=widths[k]+(widths[k+1]-widths[k])*(along/d)
   const gap=w*.5-Math.hypot(x-a.x-u*along,z-a.z-v*along)
   if(gap<.04||checked.has(x+','+z))continue
   checked.add(x+','+z)
   if(!paved(x,z))lost.push([x,z,round(gap)])
 }
}
const surface={samples:checked.size,gaps:lost.length}
assert.equal(lost.length,0,'missing pavement inside Chestnut edge '+JSON.stringify(lost.slice(0,8)))
const absent=fronts.drives.filter(([id,side,[[at]]])=>!hit(drive,...road.at(at,side*3.99))).map(t=>t[0])
const blocked=poles.filter(([x,z])=>hit(walk,x,z)||hit(drive,x,z))
const misplaced=parking.filter(([x,z])=>!hit(drive,x,z))
const sample=[]
for(let t=20;t<837;t+=2){
 if([52,73,170,397,627].some(s=>Math.abs(t-s)<12))continue
 const side=t<627?1:-1
 const at=s=>Array.from({length:25},(_,i)=>4+i*.23).some(d=>hit(walk,...road.at(t,d*s)))
 sample.push([t,at(side),at(-side)])
}
const miss=sample.filter(t=>!t[1]).map(t=>t[0])
const coverage=sample.length-miss.length
const white=[],yellow=[]
for(const [i,j,off,n]of rules.index){
 if(!tiles.has([i,j].join()))continue
 for(let k=off;k<off+n;k+=13){
    if(paint[k]>1)continue
    const q=[]
    for(let a=k+1;a<k+13;a+=4)q.push(i*144+paint.readUInt16LE(a)/400-4,j*144+paint.readUInt16LE(a+2)/400-4)
    if(road.locate(q[0],q[1]).d<21)(paint[k]?yellow:white).push(q)
 }
}
let bars=0
for(const [x,z,u,v,,,,,,id]of rules.bars)if([-5,-6,-7,66734549].includes(id)){
 for(const t of [.55,1.27,1.99])assert(hit(white,x-v*t,z+u*t),'missing stop paint '+id)
 bars++
}
const grade={survey:profile(road,terrain),baked:profile(road,height)}
const summary={surface,grade,length:round(road.s),nodes:road.parts.length+1,fit:fit.fitted,heldOut:measured.length,before,after,bend,residual,intervals,
   walks:{coverage,total:sample.length,miss,maxHeight:round(maxHeight)},aprons:fronts.drives.length,absent,
   poles:poles.length,blocked,parked:parking.length,misplaced,bars}
console.log(JSON.stringify(summary))
assert(grade.baked.p95<grade.survey.p95)
assert.equal(bars,7)
assert.equal(poles.length,20)
assert.equal(parking.length,11)
assert.deepEqual(absent,[])
assert.deepEqual(blocked,[])
assert.deepEqual(misplaced,[])
assert(coverage/sample.length>.987)
for(let t of [29,144,210,359,440,505,579,599,664,737,813]){
 for(const r of [-.14,.14])assert(hit(yellow,...road.at(t,r)),'missing stripe '+[t,r])
 assert(!hit(yellow,...road.at(t)),'lost stripe separation '+t)
}
for(let t of [71,170,396,626])assert(!hit(yellow,...road.at(t,.14)))
write(path+'street.json',JSON.stringify(summary,null,2)+'\n')
if(key){
 const [header,...lines]=read(path+'trip.csv','utf8').trim().split(/\r?\n/)
 const cols=header.split(','),data=lines.map(row=>row.split(',').map(Number))
 const end=data.at(-1),middle=read(path+'run.txt','utf8').includes('driving to Regional Middle School,')
 // The campus bake places the arrival pin on the approach at the canopy.
 assert.equal(stops[3][3],'Regional Middle School')
 assert(Math.hypot(stops[3][0]-348.46,stops[3][1]-680.144)<.01)
 if(middle)assert(Math.hypot(end[0]-stops[3][0],end[1]-stops[3][1])<.08)
 const yaw=cols.indexOf('yaw_deg'),wall=cols.indexOf('wall'),speed=cols.indexOf('speed_mps')
 assert(yaw>=0&&wall>=0&&speed>=0)
 assert(read(path+'run.txt','utf8').includes('AMHERST window ride passed 1920x1080'))
 assert(middle?Math.hypot(data[0][0]-660.32,data[0][1]+1045.38)<.5:Math.hypot(end[0]-493.52,end[1]-995.83)<.3)
 assert.equal(end[speed],0)
 let prev=data[0],meters=0,spin=0,tested=0,outside=0,closestPole=Infinity,stopped=Infinity,streetMs=[]
 const misses=[],waypoints=middle?[421,554,610]:[40,130,255,401,551,643,729,822],seen=new Set()
 for(const row of data){
   const [x,z]=row,delta=Math.hypot(x-prev[0],z-prev[1]),theta=row[yaw]*Math.PI/180
   assert(delta<3,'skip over street')
   meters+=delta;spin=Math.max(spin,Math.abs((row[yaw]-prev[yaw]+900)%360-180));prev=row
   if(x< -305||z<660||z>914||x>510)continue
   const q=road.locate(x,z)
   if(q.d>5)continue
   streetMs.push(row[wall])
   for(const s of waypoints)if(Math.abs(q.s-s)<1)seen.add(s)
   if(q.s>601&&q.s<621)stopped=Math.min(stopped,row[speed])
   for(const [u,v]of poles){
      const d=(u-x)*Math.cos(theta)+(v-z)*Math.sin(theta),t=(u-x)*Math.sin(theta)-(v-z)*Math.cos(theta)
      closestPole=Math.min(closestPole,Math.hypot(Math.max(0,Math.abs(d)-.99),Math.max(0,Math.abs(t-.075)-2.045))-.24)
   }
   for(const u of [-.99,.99])for(const v of [-1.97,2.12]){
      const X=x+u*Math.cos(theta)+v*Math.sin(theta),Z=z+u*Math.sin(theta)-v*Math.cos(theta)
      tested++
      if(!paved(X,Z)){
          outside++
          if(misses.every(([a,b])=>Math.hypot(a-X,b-Z)>1))misses.push([round(X),round(Z)])
      }
   }
 }
 const perf=times=>({frames:times.length,fps:round(1000*times.length/times.reduce((a,b)=>a+b,0)),
     late:times.filter(t=>t>1000/30).length,ms:stats(times)})
 const ride={meters:round(meters),covered:[...seen],maxYawStep:round(spin),schoolMinimumSpeed:round(stopped),
    cornerSamples:tested,outside,misses,nearestPole:round(closestPole),route:perf(data.map(v=>v[wall])),street:perf(streetMs)}
 console.log(JSON.stringify(ride))
 write(path+'street-drive.json',JSON.stringify(ride,null,2)+'\n')
 assert.equal(seen.size,waypoints.length)
 assert(stopped<.1&&streetMs.length>500&&closestPole>.25&&spin<12)
 assert.equal(outside,0,'road corner placements')
}
