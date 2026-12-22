// Rebuild and sample both entry meshes in Float32. Also exercise the
// ordinary terrain split used by the apron and the graded pedestrian route.
import assert from 'node:assert/strict'
import {Model} from '../../../src/models.js'
import {height} from '../../graded-height.mjs'
import {terrainPatch,loopApron} from '../../hillside.mjs'
import {loopSites} from '../../loop-sites.mjs'
import {driveGap,prepareSurface} from '../../frontage-surfaces.mjs'
import {record,openings,world,ground,solids4591} from './house.mjs'
import {approach4591,entry4591,lot4591,seal4591} from './entry.mjs'
import survey from '../stroll/next/plan.json' with {type:'json'}
const frame=survey.sites['4591'].survey
const {base,worldRing}=record
const [door,garage]=openings
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const eq=(a,b,t=.00015)=>assert(Math.abs(a-b)<t,a+' != '+b)
const tri=(m,i)=>[0,3,6].map(j=>m.pos.slice(i+j,i+j+3).map(Math.fround))
const area=([[x,,z],[u,,v],[p,,q]])=>((p-x)*(v-z)-(u-x)*(q-z))*.5
const faces=(m,slot)=>{
 const a=[]
 for(let i=0;i<m.pos.length;i+=9)if(m.col[i]===slot)a.push(tri(m,i))
 return a
}
assert.equal(door.wall,'ring10');assert.equal(garage.wall,'ring14')
assert.equal(door.y,.88);assert.equal(garage.w,4.93)
assert(dist(lot4591.walk.step,entry4591.step)<.00001)
const approach=frame.SWALK_CL['6409'].xz
assert(dist(approach.at(-1),entry4591.base)<.0001)
const solids=solids4591()
assert.deepEqual(solids[0][5],worldRing.flat())
assert.deepEqual(solids[3].slice(0,2),frame.INFRA['4700'].xz[0])
const wall=prepareSurface({ring:worldRing})
const actual=loopSites.get("723.7,-1126.1").drive
const drive=actual.surface,walk=drive.walk
assert.deepEqual(drive.ring,lot4591.ring);assert.deepEqual(walk.ring,lot4591.walk.ring)
for(const surface of [walk,drive])assert(driveGap(surface,...solids[3])>1.8)
let landing
for(const detail of [true,false]){
 const m=new Model();approach4591(m,detail)
 assert(m.pos.every(Number.isFinite)&&m.col.every(Number.isFinite))
 assert.equal(m.pos.length,m.col.length)
 const top=faces(m,-30)
 assert.equal(top.length,2)
 for(const q of top){
  eq(area(q),1.39*.72*.5)
  for(const [,y] of q)eq(y,base+.88)
 }
 if(landing)assert.deepEqual(top,landing)
 else landing=top
 assert(m.pos.length/9<=(detail?1240:125))
 console.log(detail?'Near':'Far',m.pos.length/9)
}
const m=new Model()
loopApron(m,actual)
const asphalt=faces(m,-2)
const path=[]
for(const t of walk.triangles)terrainPatch(m,t,.036,(_,p)=>path.push(p.map(q=>q.map(Math.fround))))
const sum=a=>a.reduce((s,t)=>s+area(t),0)
eq(sum(asphalt),171.961103,.003);eq(sum(path),10.331623,.001)
function support(faces,x,z){
 for(const t of faces){
   const [a,b,c]=t,p=[x,0,z]
   const d=area(t),u=area([a,p,c])/d,v=area([a,b,p])/d
   if(u>=-.00005&&v>=-.00005&&u+v<=1.00005)
     return a[1]*(1-u-v)+b[1]*u+c[1]*v
 }
 throw Error('No contact at '+[x,z])
}
const sweep=seal4591()
let seals=0,steps=0,rise=0,minGap=Infinity
for(let i=1;i<sweep.length;i++)for(let j=0;j<=60;j++){
 const [l,low]=sweep[i-1],[r,high]=sweep[i],f=j/60,t=l+(r-l)*f
 const {u,v,a}=garage
 const [x,z]=world(u+t*Math.cos(a)-.039*Math.sin(a),v+t*Math.sin(a)+.039*Math.cos(a))
 eq(support(asphalt,x,z),base+low+(high-low)*f)
 seals++
}
// From the actual path start to 36 cm from the door. A radius .24 m
// walker stays clear of the wall and every collidable fixture.
const route=[...approach.slice(0,-1),world(door.u,door.v+.36)]
for(let i=1;i<route.length;i++){
 const [a,b]=route[i-1],[c,d]=route[i],n=Math.ceil(Math.hypot(c-a,d-b)/.015)
 for(let j=0;j<=n;j++){
   const x=a+(c-a)*j/n,z=b+(d-b)*j/n
   minGap=Math.min(minGap,driveGap(wall,x,z))
   const floor=support(path,x,z)
   eq(floor,height(x,z)+.036)
   if(dist([x,z],entry4591.base)<.719){
     eq(support(landing,x,z),base+.88)
     rise=Math.max(rise,base+.88-floor)
   }
   steps++
 }
}
assert(minGap>.359&&rise>.15&&rise<.17)
eq(door.y-(ground(door.u,door.v+.72)+.036),.15344)
console.log({asphalt:sum(asphalt),path:sum(path),seals,steps,rise,minGap})
