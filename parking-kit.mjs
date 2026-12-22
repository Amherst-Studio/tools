// The survey supplies runs of paint, the current street graph supplies
// clearance, and the elevations below come from the final driving surface.
import {Model} from '../src/models.js'
import {height} from './graded-height.mjs'
import {random} from '../src/geo.js'
import plan from '../src/parking.json' with {type:'json'}
import {writeFileSync,mkdirSync} from 'node:fs'
export const replacements=new Set(plan.replace)
const out='output/bays-study/'
const point=(x,z,a,u,v)=>[x+Math.cos(a)*u-Math.sin(a)*v,z+Math.sin(a)*u+Math.cos(a)*v]
const steel='#b8bfbd',galv='#d4d8d6',frame='#76848b',concrete='#99978d'
function blockAt(blocks,x,z){
 const k=[Math.floor(x/144),Math.floor(z/144)].join()
 if(!blocks.has(k))blocks.set(k,{mesh:new Model(),instances:[]})
 return blocks.get(k)
}
function carport(blocks,[oid,num,x,z,w,d,a,legs]){
 const mesh=blockAt(blocks,x,z).mesh
 mesh.frame(x,0,z,a)
 const at=(u,v)=>point(x,z,a,u,v)
 const ground=(u,v)=>height(...at(u,v))
 // Follow long slopes without letting the lower edge intersect the cars.
 const du=(ground(w*.43,0)-ground(-w*.43,0))/(w*.86)
 const dv=(ground(0,d*.39)-ground(0,-d*.39))/(d*.78)
 const fall=Math.max(-.104,Math.min(.104,dv-.047*Math.cos(a)))
 const plane=(u,v)=>u*du+v*fall
 let eave=-Infinity
 for(let u=0;u<=Math.ceil(w/2);u++)for(let v=0;v<=Math.ceil(d/2);v++){
   const U=w*(u/Math.ceil(w/2)-.5),V=d*(v/Math.ceil(d/2)-.5)
   eave=Math.max(eave,ground(U,V)-plane(U,V))
 }
 const roof=(u,v,h=0)=>[u,eave+4.18+plane(u,v)+h,v]
 const deck=(l,r,b,t,h,color,flip=false)=>{
   const A=roof(l,b,h),B=roof(r,b,h),C=roof(r,t,h),D=roof(l,t,h)
   if(flip)mesh.quad(A,B,C,D,color);else mesh.quad(A,D,C,B,color)
 }
 const end=w*.5,side=d*.5
 // Closed fascia, galvanized runners and a separate warm underside.
 deck(-end,end,-side,side,-.088,'#959b9b',true)
 deck(-end,end,-side,side,-.019,'#acb6bc')
 for(const s of [-1,1]){
   let v=side*s,u=end*s
   mesh.quad(roof(-end,v),roof(end,v),roof(end,v,-.194),roof(-end,v,-.194),galv)
   mesh.quad(roof(u,-side),roof(u,side),roof(u,side,-.194),roof(u,-side,-.194),steel)
 }
 const cols=Math.round(w/1.16),rows=Math.round(d/2.15),rand=random(oid)
 const cells=['#314352','#3a4d5c','#405261','#334857','#394958']
 for(let j=0;j<rows;j++){
   const v=-side+j*d/rows
   for(let i=0;i<cols;i++){
      const u=-end+i*w/cols
      deck(u+.016,u+w/cols-.016,v+.024,v+d/rows-.024,0,cells[Math.floor(rand()*cells.length)])
   }
   // A channel along each horizontal joint is visible from the aisle.
   for(const t of [v-.041,v+.041]){
      mesh.quad(roof(-end,t,-.089),roof(end,t,-.089),roof(end,t,-.209),roof(-end,t,-.209),frame)
   }
   deck(-end,end,v-.078,v+.078,-.21,steel,true)
 }
 for(const [u,v,X,Z]of legs){
    const b=blockAt(blocks,X,Z),base=height(X,Z)
    ;(b.solids??=[]).push([X,Z,.66,.66,a,[]])
    const h=roof(u,v,-.34)[1]
    mesh.rod([u,base-.12,v],[u,base+.72,v],.33,.309,concrete,10)
    mesh.box(u,base+.735,v,.46,.056,.46,frame)
    // Rolled section, two flanges, yellow foot and a knee either side.
    for(const s of [-1,1]){
       mesh.box(u+.14*s,(base+h+.68)*.5,v,.028,h-base-.67,.31,steel)
       mesh.rod([u,Math.max(base+2.49,h-1.61),v],roof(u,v+s*2.03,-.52),.077,.071,steel,5)
    }
    mesh.box(u,(base+h+.68)*.5,v,.28,h-base-.67,.044,frame)
    mesh.box(u,base+1.034,v,.343,.53,.345,'#e0a338')
    const l=d<19?-side:v<0?-side:0,r=d<19?side:v<0?0:side
    for(const q of [-.058,.058])mesh.quad(roof(u+q,l,-.21),roof(u+q,l,-.53),roof(u+q,r,-.53),roof(u+q,r,-.21),steel)
    deck(u-.121,u+.121,l,r,-.533,galv,true)
    mesh.box(u,roof(u,v,-.574)[1],v,.56,.076,.56,frame)
 }
 return [oid,num,x,z,w,d,a,eave,du,fall,cols*rows]
}
export function installBays(blocks,trees,lamps){
 const roofs=plan.solar.map(row=>carport(blocks,row))
 const close=new Map(),used=[]
 function nearby(x,z){
    const k=[Math.floor(x/12),Math.floor(z/12)].join()
    if(!close.has(k))close.set(k,[])
    return close.get(k)
 }
 function mark(x,z,r){
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)nearby(x+i*12,z+j*12).push([x,z,r])
 }
 for(const [x,z]of [...trees,...lamps])mark(x,z,3.16)
 for(const {instances}of blocks.values())for(const [id,x,,z]of instances){
    if(id>=44&&id<=49)mark(x,z,5.77)
 }
 // Retain the measured gap between pairs even for an angled row.
 // Reject the whole candidate when an existing stall overlaps it.
 const scales=[.925,.958,.942,.934,.952,.964]
 function overlaps(x,z,a){
   const c=Math.cos(a),s=Math.sin(a)
   return nearby(x,z).some(([X,Z,r,A])=>{
      if(r)return (x-X)**2+(z-Z)**2<r*r
      if((x-X)**2+(z-Z)**2>33)return false
      const t=Math.cos(A),v=Math.sin(A)
      const test=(u,w)=>Math.abs(u*(x-X)+w*(z-Z))>
        (Math.abs(u*c+w*s)+Math.abs(u*t+w*v))*1.025+(Math.abs(w*c-u*s)+Math.abs(w*t-u*v))*2.49
      return !test(c,s)&&!test(-s,c)&&!test(t,v)&&!test(-v,t)
   })
 }
 for(const [fid,f,g,x,z,yaw] of plan.spaces){
    const r=random((f*31241+g*4711+fid*2199701)>>>0)
    const fill=({570:.755,630:.67,606:.86,583:.75,809:.185,729:.54,833:.48,867:.42,157:.49,964:.43})[fid]??(.197+random(fid*103487)()*.31)
    if(r()>fill)continue
    const a=yaw+(r()<.72?Math.PI:0)+(r()-.5)*.032
    if(overlaps(x,z,a))continue
    const Y=height(x,z),at=(u,v)=>height(...point(x,z,a,u,v))
    const dx=(at(1,0)-at(-1,0))*.5,dz=(at(0,2)-at(0,-2))*.25
    if(Math.abs(dx)>.069||Math.abs(dz)>.103)continue
    if([-1,1].some(u=>[-2.03,2.03].some(v=>Math.abs(at(u,v)-(Y+dx*u+dz*v))>.074)))continue
    const id=Math.floor(r()*6),scale=scales[id]
    const pose=[44+id,x,Y+.012,z,a,scale,scale+.022,scale]
    blockAt(blocks,x,z).instances.push(pose)
    used.push([fid,f,g,...pose])
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)nearby(x+i*12,z+j*12).push([x,z,0,a])
 }
 // Ship only the per-roof plane, in metres, for the chase camera and rain.
 if(process.argv[1].endsWith('/architecture.mjs')){
   mkdirSync(out,{recursive:true})
   writeFileSync(out+'placements.json',JSON.stringify(used))
   writeFileSync(out+'roofs.json',JSON.stringify(roofs))
   const pack=Float32Array.from(roofs.flatMap(r=>r.slice(2,10)))
   writeFileSync('Unity/Assets/StreamingAssets/Amherst/shelter.bin',Buffer.from(pack.buffer))
 }
 console.log('Parking',used.length,'vehicles',roofs.length,'roofs',roofs.reduce((s,r)=>s+r.at(-1),0),'modules')
}
