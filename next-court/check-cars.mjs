import assert from 'node:assert/strict'
import fs from 'node:fs'
import {readTile} from './car-tile.mjs'
import {checkCars3528} from './parked.mjs'
import lot from '../../scripts/next-court/lot-east.json' with {type:'json'}
import {eastLift} from '../../scripts/next-court/shared-east.mjs'
const {rows,obstacles}=readTile('Unity/Assets/StreamingAssets/Amherst')
const poses=[...checkCars3528(rows)],ring=lot.exterior.flat()
assert.throws(()=>checkCars3528([...poses,poses[0]]))
const changed=structuredClone(poses);changed[0][1]+=.01
assert.throws(()=>checkCars3528(changed))
assert.throws(()=>checkCars3528(poses.slice(0,4)))
import {height} from '../../scripts/graded-height.mjs'
import paint from './paint.json' with {type:'json'}
import {inside} from '../../src/geo.js'
import {Vector2 as V,Vector3 as V3} from 'three'
assert.equal(checkCars3528(poses).size,5)
const b=fs.readFileSync('Unity/Assets/Resources/Afterhours/Cars/Traffic.bytes')
const road=JSON.parse(fs.readFileSync('Unity/Assets/StreamingAssets/Amherst/routes.bin')).roads[574]
assert.equal(road[0],'497 East Pleasant Street')
assert.equal(road[1],1)
assert.equal(b.readUInt32LE(0),0x32524143)
const models=[]
let k=12+b.readUInt32LE(4)*6+b.readUInt32LE(8)*3
for(let id=44;id<50;id++){
 const [w,l,r,t,f,a]=Array.from({length:6},(_,i)=>b.readFloatLE(k+4*i));k+=24
 const points=[]
 for(let part=0;part<9;part++){
   const n=b.readUInt32LE(k),j=b.readUInt32LE(k+4);k+=8
   for(let m=0;m<n;m++){
     const [x,y,z]=[0,4,8].map(o=>b.readFloatLE(k+m*32+o))
     if(part%3!==2)points.push([x,y,z,-1]);else
       for(let side of [-1,1])for(let axle of [f,a]) points.push([side*(t+x),y+r,-axle+side*z,(part/3|0)*4+(side===1?2:0)+(axle===a?1:0)])
   }
   k+=n*32+j*2
 }
 const half=points.reduce(([u,v],[x,y,z])=>[Math.max(u,Math.abs(x)),Math.max(v,Math.abs(z))],[0,0])
 models.push({points,half})
}
assert.equal(b.length,k)
const fmt=x=>+x.toFixed(3)

const rectangles=[],details=[]
function rect(x,z,yaw,w,l){return {x,z,u:new V(Math.cos(yaw),Math.sin(yaw)),v:new V(Math.sin(yaw),-Math.cos(yaw)),w,l}}
function sep(a,b){
 const d=new V(a.x-b.x,a.z-b.z)
 function e(r,v){return Math.abs(v.dot(r.u))*r.w+Math.abs(v.dot(r.v))*r.l}
 return Math.max(...[a.u,a.v,b.u,b.v].map(v=>Math.abs(v.dot(d))-e(a,v)-e(b,v)))
}
const sides=[['west',0],['west',3],['west',6],['east',2],['east',3]]
const upper={west:[[160.85648,-468.84913],[166.15,-467.98545]]}
for(let i=0;i<poses.length;i++){
 const [side,j]=sides[i],[a1,b1]=paint[side][j-1]||upper[side],[d1,c1]=paint[side][j],bay=[a1,b1,c1,d1],poly=bay.flat()
 const margin=(side,x,z)=>{
  const [a,b]=bay[side],[c,d]=bay[(side+1)%4]
  return ((c-a)*(z-b)-(d-b)*(x-a))/Math.hypot(c-a,d-b)
 }
 const [id,x,y,z,yaw,s]=poses[i],{points,half}=models[id-44],c=Math.cos(yaw),f=Math.sin(yaw)
 const forward=new V3(2*f,height(x+f,z-c)-height(x-f,z+c),2*c).normalize()
 const right=new V3(2*c,height(x+c,z+f)-height(x-c,z-f),-2*f).normalize()
 const up=forward.clone().cross(right).normalize()
 right.copy(up).cross(forward).normalize()
 let walk=Infinity,lane=Infinity,off=0,tw=0
 const contact=Array(12).fill(Infinity)
 for(const [a,h,d,m] of points){
   const p=x+s*(a*right.x+h*up.x+d*forward.x)
   const q=z-s*(a*right.z+h*up.z+d*forward.z)
   assert(inside(p,q,poly)); if(!inside(p,q,ring)) {off++; if(m>=0)tw++}
   walk=Math.min(walk,margin(1,p,q),margin(3,p,q));lane=Math.min(lane,margin(0,p,q),margin(2,p,q))
   if(m>=0){const dz=y+s*(a*right.y+h*up.y+d*forward.y)-height(p,q)-eastLift(p,q);contact[m]=Math.min(contact[m],dz);}
 }
 const collider=rect(x,z,yaw,s,s*(id===47?2.53:2.43)),body=rect(x,z,yaw,s*half[0],s*half[1])
 assert.equal(off,0)
 assert.equal(tw,0)
 assert(contact.every(d=>Math.abs(d)<.011))
 assert(Math.abs(y-height(x,z)-.012)<.04)
 for(const prev of rectangles){
   assert(sep(collider,prev.collider)>.25)
   assert(sep(body,prev.body)>.25)
 }
 rectangles.push({collider,body})
 details.push({id,x,z,points:points.length,off,tw,ends:fmt(walk),sides:fmt(lane),tireMM:contact.map(v=>Math.round(v*1000)).join(','),gap:i?fmt(sep(body,rectangles[i-1].body)):null})
}
console.table(details)
let closest=Infinity
for(const file of ['east-court','east-detail']){
 const shots=fs.readFileSync('scripts/next-court/'+file+'.csv','utf8').trim().split('\n')
 for(const line of shots){
  const [name,x,z,,,lift]=line.split(',');if(+lift>2)continue
  const camera=rect(+x,+z,0,0,0)
  for(const {collider} of rectangles){
    const clearance=sep(camera,collider)
    closest=Math.min(closest,clearance)
    assert(clearance>.15,name+' obstructed')
  }
 }
}
console.log('Minimum low camera clearance',fmt(closest),'m, total vertices',details.reduce((a,b)=>a+b.points,0))

