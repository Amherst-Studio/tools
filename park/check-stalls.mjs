// Audit the 497 stall markings inside the actual packed tile.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import site from '../../src/entrance-574.json' with {type:'json'}
import {inside} from '../../src/geo.js'
const read=f=>fs.readFileSync(f,'utf8')
let b
{
 const index=JSON.parse(read('Unity/Assets/Resources/RoadRules.json')).index
 const [, ,at,n]=index.find(([x,z])=>x===0&&z===-4)
 const fd=fs.openSync('Unity/Assets/StreamingAssets/Amherst/paint.bin','r')
 b=Buffer.alloc(n)
 try{assert.equal(fs.readSync(fd,b,0,n,at),n)}finally{fs.closeSync(fd)}
}
assert.equal(b.length%13,0)
assert.deepEqual(site.parkingLines.map(l=>l.id),Array.from({length:13},(_,i)=>4356+i))
const lane=[...site.northEdge,...site.southTravelEdge.slice().reverse()].flat(),bay=site.parkingStrip.flat()
const marks=site.parkingLines.map(l=>l.estimated2025)
const cross=([x,z],[u,v],[a,b])=>(u-x)*(b-z)-(v-z)*(a-x)
const tri=[[],[]],area=[0,0]
for(let k=0;k<b.length;k+=13){
 const color=b[k],p=[1,5,9].map(o=>[b.readUInt16LE(k+o)/400-4,b.readUInt16LE(k+o+2)/400-580])
 if(!p.some(([x,z])=>x>=52&&x<=129&&z>=-522&&z<=-503))continue
 assert([0,1].includes(color),'unexpected paint '+color)
 const a=cross(...p)/2
 assert(a>0,'reversed or degenerate')
 area[color]+=a
 for(const [x,z] of p){
   assert(inside(x,z,color?lane:bay),'off pavement '+[x,z])
   if(color===1){
     // When packed, the four measured corners have 2.5 mm precision.
     for(let i=0;i<4;i++){
       const q=site.yellowStrip[i],r=site.yellowStrip[(i+1)%4]
       assert(cross(q,r,[x,z])/Math.hypot(q[0]-r[0],q[1]-r[1])>=-.002,'outside yellow strip')
     }
   }else{
     assert(marks.some(([[e,s],[u,v]])=>{
       const dx=u-e,dz=v-s,len=Math.hypot(dx,dz),along=((x-e)*dx+(z-s)*dz)/len
       return along>=-.002&&along<=len+.002&&Math.abs((x-e)*dz-(z-s)*dx)/len<=.053
     }),'outside fitted separator')
   }
 }
 tri[color].push(p)
}
assert.deepEqual(tri.map(q=>q.length),[78,14])
const has=(c,p)=>tri[c].some(([q,r,s])=>cross(q,r,p)>=-1e-9&&cross(r,s,p)>=-1e-9&&cross(s,q,p)>=-1e-9)
let count=0
const mix=([x,z],[u,v],t)=>[x+(u-x)*t,z+(v-z)*t]
for(const [p,q] of marks){
 const d=Math.hypot(q[0]-p[0],q[1]-p[1])
 for(let i=1;i<80;i++)for(const w of [-.057,-.047,0,.047,.057]){
   const [x,z]=mix(p,q,i/80)
   assert.equal(has(0,[x-(q[1]-p[1])*w/d,z+(q[0]-p[0])*w/d]),Math.abs(w)<.051)
   count++
 }
}
const [a,c,d,e]=site.yellowStrip
for(let i=1;i<150;i++)for(let j=1;j<30;j++){
 assert(has(1,mix(mix(a,e,i/150),mix(c,d,i/150),j/30)),'yellow gap')
 count++
}
console.log({source:'paint.bin',tile:'0,-4',bars:marks.length,triangles:tri.map(v=>v.length),area,probes:count})
