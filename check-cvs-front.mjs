// Read-only. Run from the workspace after bringing in game #222.
// Exercise the real frontage against the live room, including the rise
// from the north end and both walk-up corridors under the canopy.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Model} from '../src/models.js'
import {districtFront} from './district.mjs'
import {swatch} from './district-plan.mjs'
import {roofline} from './roofline.mjs'
import {terrain} from './terrain.mjs'
import {height} from './graded-height.mjs'
import map from '../src/map.json' with {type:'json'}

const catalog=process.argv[2]||'Unity/Assets/StreamingAssets/Rooms19/rooms.json'
const rows=JSON.parse(readFileSync(catalog)).rooms.filter(r=>r.record==='toa-9718')
assert.equal(rows.length,1,'Expected game #222 catalog')
const [r]=rows,b=map.buildings.find(q=>q[0]===-449.5&&q[1]===1455.8)
assert.equal(b[6],'CVS Pharmacy')
const m=new Model(),id=swatch(b[6]).index
assert(districtFront(m,b,terrain(b[0],b[1])+roofline(b[0],b[1],b[5]).height))
const floor=height(r.x,r.y)+r.floor
const planes=[
 ['pharmacy',r.x,r.y,r.heading+180,r.doorWidth,7.75],
 ['Tuning',-422.6,1447,Math.atan2(19.8,-2)*180/Math.PI,1.5,9]
]
let door=[],sign=0
for(let i=0;i<m.pos.length;i+=9){
 const points=[0,3,6].map(k=>m.pos.slice(i+k,i+k+3))
 const tag=m.col[i]
 if(tag===-4&&m.col[i+1]===3000+id)door.push(...points)
 if(tag===-20){
   sign++
   for(let k=i;k<i+9;k+=3){
     const u=2048*m.col[k+1],v=2048*(1-m.col[k+2])
     assert.equal(Math.floor(u/512)+4*Math.floor(v/100),id)
     assert([7,505].includes(u%512)&&[5,95].includes(v%100))
   }
 }
 for(const [name,x,z,az,width,length] of planes){
   const a=az*Math.PI/180,c=Math.cos(a),s=Math.sin(a)
   let local=points.map(([X,y,Z])=>[(X-x)*c+(Z-z)*s,(X-x)*s-(Z-z)*c,y-height(X,Z)])
   const axis=k=>local.map(p=>p[k])
   // The door jamb, pulls and kick plate lie within 20 cm of the
   // threshold. The remainder must have standing height throughout.
   if(Math.max(...axis(1))<=.2||Math.min(...axis(1))>length||
      Math.min(...axis(0))>=width/2||Math.max(...axis(0))<=-width/2)continue
   // Clip against the four edges. The room axis differs from the
   // storefront normal, so a long wall can overlap the bounding box.
   for(const [k,limit,dir] of [[0,-width/2,1],[0,width/2,-1],[1,.2,1],[1,length,-1]]){
     const cut=[]
     for(let j=0;j<local.length;j++){
       const a=local[j],b=local[(j+1)%local.length]
       const da=(a[k]-limit)*dir,db=(b[k]-limit)*dir
       if(da>=0)cut.push(a)
       if(da*db<0)cut.push(a.map((v,n)=>v+(b[n]-v)*da/(da-db)))
     }
     local=cut
   }
   if(!local.length)continue
   assert(Math.min(...axis(2))>2.1||Math.max(...axis(2))<.03,name+' apron obstructed '+i)
 }
}
assert.equal(sign,2)
assert.equal(door.length,6)
const centre=door[0].map((_,k)=>door.reduce((sum,p)=>sum+p[k],0)/door.length)
assert(Math.hypot(centre[0]-r.x,centre[2]-r.y)<.001)
const ys=door.map(p=>p[1])
assert(Math.abs(Math.min(...ys)-floor)<.001)
assert(Math.abs(Math.max(...ys)-floor-r.doorHeight)<.001)
assert(Math.abs(Math.max(...door.map(([x,_,z])=>2*Math.hypot(x-r.x,z-r.y)))-r.doorWidth)<.001)
console.log('CVS door, grade, sign and two clear approaches checked',m.pos.length/9,'triangles')
