import evidence from './evidence.json' with {type:'json'}
import {driveCenter} from '../../wildwood-drive.mjs'

const add=([x,z],[a,b],s=1)=>[x+s*a,z+s*b]
const sub=(a,b)=>add(a,b,-1),dot=([x,z],[a,b])=>x*a+z*b
const unit=p=>p.map(x=>x/Math.hypot(...p)),normal=([x,z])=>[-z,x]

// Road 809 at Strong Street. The 2025 aerial controls the twelve bar
// centres and the distinct end angles of both rails. Widths use the
// school design (606229), subject to wear and registration uncertainty.
export function strongPaint(graphic){
 const {rungs,rails,stop:[a,b]}=evidence.ortho
 const t=unit(sub(rungs.at(-1),rungs[0])),n=normal(t)
 const edges=rungs.flatMap(p=>[dot(p,t)-.3048,dot(p,t)+.3048])
 // Split the inside rail edges at each bar. Both colours and all
 // boundaries then use identical vertices when cut to terrain triangles.
 const bands=rails.map(([p,q])=>{
   const u=dot(p,t),v=dot(q,t)
   if(u>=edges[0]||v<=edges.at(-1))throw Error('Check Strong rail extents')
   return [p,...edges.map(x=>add(p,sub(q,p),(x-u)/(v-u))),q]
     .map(r=>[add(r,n,-.1524),add(r,n,.1524)])
 })
 const [north,south]=bands
 for(let i=1;i<north.length;i++){
   for(const band of bands)graphic([band[i-1][0],band[i][0],band[i][1],band[i-1][1]],0)
   if(!(i%2))graphic([north[i-1][1],north[i][1],south[i][0],south[i-1][0]],0)
 }

 // Only one visible outbound stop bar. The short returns of the centre
 // pair and bicycle edge are inferred from the plans and meet the first
 // schoolpath-paint segments at their original square caps, without
 // extending either bicycle lane into a pedestrian landing.
 const axis=unit(sub(b,a)),side=normal(axis)
 const end=(s,h)=>add(add(a,axis,s),side,h)
 const seam=normal(unit([driveCenter(215.6)-driveCenter(210.6),5]))
 let start=0
 const bar=finish=>{
   graphic([end(start,-.1524),end(finish,-.1524),end(finish,.1524),end(start,.1524)],0)
   start=finish
 }
 for(const [station,dx,width,color] of [[.065,-.125,.103,1],[.315,.125,.103,1],[3.39,3.05,.115,0]]){
   const p=[driveCenter(210.6)+dx,210.6]
   const l=station-.0508,r=station+.0508
   bar(l);bar(r)
   graphic([end(l,.1524),end(r,.1524),add(p,seam,-width/2),add(p,seam,width/2)],color)
 }
 bar(Math.hypot(...sub(b,a)))
}

// On way 477 only, keep the north edge continuous. Estimate the worn
// break in the paired yellow and the south white from the plans and
// aerial. Solve on the offset line, including the width taper to the east.
export function strongCut(a,b,offset,color,edge){
 // End the original gutter and outer trim at the first fitted
 // curb joints. Leave the north shoulder and road paint independent.
 const trim=color>=2&&edge===2&&offset>0
 if(!(trim||color===1||color===0&&edge===1&&offset>0))return []
 const [lo,hi]=trim?[35.19,59.4]:color===1?[40,53]:[38,58]
 if(b.p[0]<lo-5||a.p[0]>hi+5)return []
 const u=trim?a.half+.054:color===1?offset:a.lateral,v=trim?b.half+.054:color===1?offset:(b.lateral??3.48)
 const x=t=>a.p[0]+(b.p[0]-a.p[0])*t+
    (a.normal[0]+(b.normal[0]-a.normal[0])*t)*(u+(v-u)*t)
 if(x(1)<=lo||x(0)>=hi)return []
 function station(s){
   let l=0,r=1
   for(let k=0;k<24;k++){
     const t=(l+r)/2
     if(x(t)<s)l=t
     else r=t
   }
   return a.d+(b.d-a.d)*(l+r)/2
 }
 return [[station(lo),station(hi)]]
}
