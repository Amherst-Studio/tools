// TOA09 bituminous sidewalk rings around Main at North and South Whitney.
// XZ is unshifted. The 12–35 mm reveal is an inferred rendering allowance.
// The old town record does not establish a raised granite kerb or warning pad.
import {height} from '../../graded-height.mjs'
import {plane} from '../../site-tools.mjs'
import paths from './walk-orig.json' with {type:'json'}
const [NW,NE,SW,SE]=paths.map(q=>q.p)
if(paths.map(q=>[q.id,q.type,q.p.length].join('/')).join()!=='5306/BITUMINOUS/48,5171/BITUMINOUS/13,5134/BITUMINOUS/29,5121/BITUMINOUS/13')
 throw Error('Review Main walk survey')
export const walks=[NW,NE.slice(4,13),SW.slice(1,20),SE]
export const lips=[NW.slice(8,15),NE.slice(6,11),SW.slice(3,8),SE.slice(8,11)]
// Changes of gradient coincide with the terrain lattice. The asphalt
// thins to the deck bias at both crossings and at each drive or handoff.
const shoulder=(x,a,b)=>Math.max(0,Math.min(1,(x-a)/6,(b-x)/6))
export function lift(x,z){
 const rise=z<1584
   ? shoulder(x,501,528)+shoulder(x,549,564)+shoulder(z,1542,1569)
   : shoulder(x,501,522)+shoulder(x,540,564)+shoulder(z,1593,1611)
 return .012+.023*rise
}
export function junctionWalk(m,key){
 const rings=key==='3,10'?walks.slice(0,2):key==='3,11'?walks.slice(2):null
 if(!rings)throw Error('Unexpected Main walk cell')
 m.frame()
 const top=([x,z])=>[x,height(x,z)+lift(x,z),z]
 function fill(poly){
   plane(poly,q=>{
     for(let i=2;i<q.length;i++){
       const [a,b,c]=[q[0],q[i-1],q[i]]
       const d=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
       if(Math.abs(d)<1e-8)continue
       for(const p of d>0?[a,c,b]:[a,b,c]){
         const x=p[0]-534,z=p[1]-1581
         m.pos.push(...top(p))
         m.col.push(-28,(.8*x+.6*z)/4.75,(-.6*x+.8*z)/4.75)
       }
     }
   })
 }
 // Panel boundaries follow pairs of measured stations. Avoid long
 // near-collinear diagonals through the west path and private walk 5227.
 const panel=(q,...indices)=>fill(indices.map(i=>q[i]))
 const fan=(q,center,start,end)=>{
   for(let i=start;i<end;i++)panel(q,center,i,i+1)
 }
 if(key==='3,10'){
   panel(NW,0,45,46,47)
   panel(NW,0,1,44,45)
   panel(NW,1,2,43,44)
   const stations=[[2,43],[3,42],[4,41],[5,40],[6,39],[7,38],[8,37],
     [9,36],[10,35],[11,34],[12,33],[13,32],[14,31],[18,31],[19,30]]
   for(let i=1;i<stations.length;i++){
      const [a,b]=stations[i-1],[c,d]=stations[i]
      if(d===b)fan(NW,b,a,c)
      else panel(NW,a,c,d,b)
   }
   panel(NW,19,20,27,28)
   fan(NW,19,28,30)
   fan(NW,27,20,26)
   panel(NE,4,5,11,12)
   panel(NE,5,6,11)
   fan(NE,11,6,10)
 }else{
   panel(SW,1,2,16,17)
   fan(SW,1,17,19)
   panel(SW,2,3,15,16)
   fan(SW,15,3,7)
   panel(SW,7,8,14,15)
   panel(SW,8,9,13,14)
   fan(SW,13,9,12)
   fan(SE,12,0,4)
   panel(SE,4,5,11,12)
   fan(SE,11,5,8)
   fan(SE,11,8,10)
 }
 const foot=([x,z])=>[x,height(x,z)-.012,z]
 for(const ring of rings)for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length],cuts=[0,1]
    for(const f of [p=>p[0],p=>p[1],p=>p[0]+p[1]]){
      const u=f(a),v=f(b)
      for(let d=3*Math.ceil((Math.min(u,v)+.00001)/3);d<Math.max(u,v)-.00001;d+=3)
        cuts.push((d-u)/(v-u))
    }
    cuts.sort((u,v)=>u-v)
    const point=t=>a.map((v,k)=>v+t*(b[k]-v))
    for(let k=1;k<cuts.length;k++){
      const l=point(cuts[k-1]),r=point(cuts[k])
      m.quad(top(l),top(r),foot(r),foot(l),'#58554f')
    }
 }
 return m
}
