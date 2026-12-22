// Approach at Wildwood. The two registered paint baselines fix the cut
// width. Keep the existing edges and joints of the school-front walk.
// Heights, flared wings and landing are estimates for the current terrain.
import assert from 'node:assert/strict'
import {height} from './graded-height.mjs'
import {plane} from './site-tools.mjs'
import {schoolFrame} from './school-sites.mjs'
import building from '../src/wildwood.json' with {type:'json'}
import packet from '../src/wildwood-parking.json' with {type:'json'}

const left=-46.24,right=-39.08,front=-9.43,join=-6.18
const h=.098,lip=.016,level=3.853
// 3.87 m floor and 2.175 m doors centered 1.077 m above the floor.
// Keep the top 6.5 mm below the lowest edge of the door leaf.
function crossing(id){
 const [du,dv]=packet.registration.offsetUV
 const [[x,z],[u,v]]=packet.crosswalk.find(s=>s.id===id).line
 const t=(front-z-dv)/(v-z)
 assert(t>0&&t<1)
 return x+du+t*(u-x)
}
export function wildwoodCut(m,{world}=schoolFrame('wild')){
 const a=crossing(26150),b=crossing(19636)
 assert(Math.abs(b-a-3.250631)<.00001,'Review crossing return')
 // [x, z, height above current terrain, landing blend, texture U, V]
 function point(u,v,y=h,flat=0){
  return [...world(u,v),y,flat,(u-left)/3.58,(v-join)/(v<join?4.28:3.6)]
 }
 const xyz=([x,z,lift,w])=>{
  const base=height(x,z)+lift
  return [x,base+w*(level-base),z]
 }
 let area=0
 function top(A,B,C,D){
  // Split triangles on all three grading axes. Only horizontal surfaces
  // receive -6 ScoredConcrete, the shared pedestrian floor marker.
  for(const tri of [[A,B,C],[C,D,A]])plane(tri,p=>{
   for(let i=2;i<p.length;i++){
    const v=[p[0],p[i-1],p[i]]
    const [[x,z],[u,r],[s,t]]=v,det=(u-x)*(t-z)-(s-x)*(r-z)
    if(Math.abs(det)<1e-8)continue
    assert(det<0,'Inverted approach slab')
    area-=det/2
    for(const q of v){
      m.pos.push(...xyz(q))
      m.col.push(-6,q[4],q[5])
    }
   }
  })
 }
 const cols=[left,a,b,right]
 for(let i=1;i<cols.length;i++){
  const l=cols[i-1],r=cols[i]
  // The two splays slope toward the cut. Choose diagonals which continue
  // the level sidewalk behind each triangular return.
  const p=point(l,front,l===left?h:lip),q=point(r,front,r===right?h:lip)
  const e=point(l,-7.29),f=point(r,-7.29)
  if(i===1)top(e,f,q,p)
  else top(p,e,f,q)
  top(e,point(l,join),point(r,join),f)
 }
 // One continuous route across the former second curb, under the canopy
 // and up to the doors. Blend down to a level pad in the final approach.
 const rows=[[join,0],[-3.18,0],[-.31,1]]
 for(let j=1;j<rows.length;j++){
  const [v,s]=rows[j-1],[w,t]=rows[j]
  top(point(left,v,h,s),point(left,w,h,t),point(right,w,h,t),point(right,v,h,s))
 }
 // Terminate the landing against the actual four recessed wall corners.
 // Keep the original side edges up to their intersections with the wall.
 const [tl,tbl,tbr,tr]=building.outline.slice(23,27)
 assert.deepEqual([tl,tbl,tbr,tr],[[-45.4,-.19],[-45.4,1.58],[-39.8,1.58],[-39.8,-.19]])
 const atX=([x,z],[u,v],a)=>z+(v-z)*(a-x)/(u-x)
 const wallL=atX(building.outline[22],tl,left),wallR=atX(tr,building.outline[27],right)
 const flat=(u,v)=>point(u,v,h,1)
 const line=[ [left,wallL], tl, tr, [right,wallR] ]
 for(let j=1;j<line.length;j++){
  const p=line[j-1],q=line[j]
  top(flat(p[0],-.31),flat(...p),flat(...q),flat(q[0],-.31))
 }
 top(flat(...tl),flat(...tbl),flat(...tbr),flat(...tr))
 // Exposed risers meet the same grade cuts. -3 CampusConcrete is vertical
 // cladding only. There are no side faces between adjoining paving panels.
 function apron(A,B){
   const cuts=[0,1]
   for(const [s,t]of [[A[0],B[0]],[A[1],B[1]],[A[0]+A[1],B[0]+B[1]]])
    for(let k=3*Math.ceil(Math.min(s,t)/3);k<Math.max(s,t);k+=3)cuts.push((k-s)/(t-s))
   cuts.sort((a,b)=>a-b)
   const pair=t=>{
    const p=A.map((x,i)=>x+t*(B[i]-x))
    return [[p[0],height(p[0],p[1])-.018,p[1]],xyz(p)]
   }
   for(let j=1;j<cuts.length;j++){
    if(cuts[j]-cuts[j-1]<1e-6)continue
    const [P,Q]=pair(cuts[j-1]),[R,S]=pair(cuts[j])
    for(const [x,y,z] of [P,R,S,S,Q,P]){
      m.pos.push(x,y,z)
      m.col.push(-3,(x+z)/3.24,y/3.24)
    }
   }
 }
 const lows=[h,lip,lip,h]
 for(let i=1;i<cols.length;i++)apron(point(cols[i],front,lows[i]),point(cols[i-1],front,lows[i-1]))
 for(let j=1;j<rows.length;j++){
  const [v,s]=rows[j-1],[w,t]=rows[j]
  apron(point(left,v,h,s),point(left,w,h,t))
  apron(point(right,w,h,t),point(right,v,h,s))
 }
 apron(flat(left,-.31),flat(left,wallL))
 apron(flat(right,wallR),flat(right,-.31))
 const target=(right-left)*(-.19-front)+5.6*1.77+(.84*(wallL+.19)+.72*(wallR+.19))/2
 assert(Math.abs(area-target)<1e-5)
 return m
}
