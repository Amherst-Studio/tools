// Validate on emitted Float32 geometry, with a reusable site check.
import assert from 'node:assert/strict'
import {Model} from '../../src/models.js'
import {schoolFrame} from '../../scripts/school-sites.mjs'
import {bikeRacks,bikeRackSolids} from './kit.mjs'
import {pathToFileURL} from 'node:url'
const near=(a,b,t=.00005)=>assert(Math.abs(a-b)<t,a+' vs '+b)
const mid=ring=>[0,1,2].map(i=>ring.reduce((s,p)=>s+p[i],0)/ring.length)
export function checkKit(frame,places,top,inside){
 const m=new Model()
 m.frame(20,100,5,.36)
 const info=bikeRacks(m,frame,places,top),boxes=bikeRackSolids(frame,places)
 assert.equal(info.length,3);assert.equal(boxes.length,3)
 assert.equal(m.pos.length,m.col.length);assert.equal(m.pos.length/9,4212)
 assert(m.pos.every(Number.isFinite));assert(m.col.every(x=>x>0&&x<1))
 const pos=Float32Array.from(m.pos),reports=[]
 for(let k=0;k<3;k++){
   const [X,Z,w,d,ang,poly]=boxes[k],c=Math.cos(ang),s=Math.sin(ang)
   assert.deepEqual(poly,[])
   const [u,v,yaw]=places[k],[x,z]=frame.world(u,v)
   near(x,X);near(z,Z);near(ang,yaw+frame.a)
   const p=Array.from({length:1404*3},(_,i)=>{
     const off=k*1404*9+i*3
     return Array.from(pos.subarray(off,off+3))
   })
   // Every cap, section and collar triangle has nonzero area. All pipe
   // edges have two opposite uses including both buried end caps.
   const edges=new Map()
   for(let i=0;i<p.length;i+=3){
     const [a,b,q]=p.slice(i,i+3)
     const e=b.map((x,j)=>x-a[j]),f=q.map((x,j)=>x-a[j])
     assert(Math.hypot(...[0,1,2].map(j=>e[j]*f[(j+1)%3]-e[(j+1)%3]*f[j]))>1e-6)
     const face=i/3
     if(face<1254||face>=1326&&face<1332)for(const [l,r]of [[a,b],[b,q],[q,a]]){
       const A=l.join(),B=r.join(),key=A<B?A+'/'+B:B+'/'+A
       const signs=edges.get(key)??[];signs.push(A<B?1:-1);edges.set(key,signs)
     }
   }
   for(const e of edges.values())assert(e.length===2&&e[0]===-e[1])
   const rel=p.map(([x,h,z])=>[(x-X)*c+(z-Z)*s,h,(z-Z)*c-(x-X)*s])
   for(const [t,h,b]of rel)assert(Math.abs(t)<w/2+.00004&&Math.abs(b)<d/2+.00004)
   if(inside)for(const [x,,z]of p)assert(inside(x,z),'outside pad')
   const pipe=rel.slice(0,1248*3),ends=info[k].feet
   const centers=[]
   let gap=Infinity
   for(let j=0;j<=78;j++){
      const start=j===78?77*48+1:j*48
      const ring=Array.from({length:8},(_,i)=>rel[start+i*6])
      const center=mid(ring)
      centers.push(center)
      near(center[2],0)
      for(const q of ring)near(Math.hypot(...q.map((v,h)=>v-center[h])),2.375*.0254/2)
      if(j!==0&&j!==78)for(let i=0;i<8;i++){
        const [x,y,z]=p[start+i*6]
        gap=Math.min(gap,y-top(x,z))
      }
   }
   assert(gap>.035,'low curve too close to slab')
   const peaks=centers.filter(([,h],j)=>h>centers[j-1]?.[1]&&h>centers[j+1]?.[1])
   const folds=centers.filter(([,h],j)=>h<centers[j-1]?.[1]&&h<centers[j+1]?.[1])
   assert.equal(peaks.length,4);assert.equal(folds.length,3)
   const extents=pipe.map(q=>q[0])
   near(Math.max(...extents)-Math.min(...extents),90*.0254)
   const high=Math.max(...pipe.map(p=>p[1])),ds=ends.map(([x,y,z],side)=>{
     near(top(x,z),y);near(centers[side?78:0][1],y-.16)
     const foot=side?1332*3:1254*3
     for(let i=0;i<12;i++){
       let [a,h,b]=p[foot+i*6]
       near(h-top(a,b),-.013)
       ;[a,h,b]=p[foot+2*72+i*6]
       near(h-top(a,b),.013)
     }
     return high-y
   })
   near((ds[0]+ds[1])/2,36*.0254)
   assert(ds.every(d=>d>34*.0254&&d<38*.0254),'endpoint height outside range')
   reports.push({gap,heights:ds,ends})
 }
 return {triangles:m.pos.length/9,boxes,reports}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 // Synthetic grade fixture only. No proposed location is inferred from it.
 const frame=schoolFrame('wild')
 const places=[-3,0,3].map(i=>[i,0,-.45])
 const result=checkKit(frame,places,(x,z)=>.012*x-.007*z)
 console.log('Profile and sloped contact fixture passed',result.triangles,'faces')
 if(process.argv.includes('--west-grade')){
   const {height}=await import('../../scripts/graded-height.mjs')
   const gaps=[],heights=[]
   // Sensitivity sweep only. No placement or proposed geometry is written.
   for(let u=-84;u<=-73;u++)for(let v=-4;v<=0;v++){
     const rows=checkKit(frame,[-3,0,3].map(i=>[u+i,v,0]),height)
     for(const q of rows.reports){heights.push(...q.heights);gaps.push(q.gap)}
   }
   console.log('Grade sweep n, height range, minimum gap (m)',gaps.length,
     Math.min(...heights),Math.max(...heights),Math.min(...gaps))
 }
}
