// South side of Strong St at Wildwood. Reconcile the surviving mitered
// walk panels with the registered crossing. All lifts are game offsets.
import {height} from '../../graded-height.mjs'
import {plane} from '../../site-tools.mjs'
import {stone} from '../../curbstone.mjs'
import {margin} from '../../curb-margins.mjs'
import {northWest,southWest,northEast,southEast} from './edge.mjs'

export const strongPanel=(name,a,sign)=>name==='Strong Street' && sign===1 &&
 ((a>35&&a<43)||(a>55.5&&a<58))
const mix=(a,b,t)=>a.map((n,j)=>n+(b[j]-n)*t)
const dist=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1])
const top=([x,z,h])=>[x,height(x,z)+h,z]
const width=.31
export function strongCurbs(){
 const runs=[]
 for(const [path,side,upper,fade]of [[northWest,1,true,2.7432],[southWest,1,false,2.37744],
                 [northEast,-1,true,.9144],[southEast,-1,false,.9144]]){
   let len=0
   const knots=path.map((p,i)=>{
     if(i)len+=dist(path[i-1],p)
     const unit=(a,b)=>[(a[0]-b[0])/dist(a,b),(a[1]-b[1])/dist(a,b)]
     const a=i?unit(p,path[i-1]):unit(path[1],p)
     const b=i+1<path.length?unit(path[i+1],p):a
     const m=side*width/(1+a[0]*b[0]+a[1]*b[1])
     let back=[p[0]-(a[1]+b[1])*m,p[1]+(a[0]+b[0])*m]
     if(i===0&&upper)back=side>0?[35.27238768653695,205.08892746506922]:
                                  [59.39419006461217,198.83918048029327]
     return {p,back,s:len}
   })
   // Fade to a flush kerb at each opening and ease down at the open
   // driveway ends. The old curb top is 142 mm at both northern joints.
   for(const k of knots){
     const t=Math.min(1,(upper?len-k.s:k.s)/fade,upper?1:(len-k.s)/2.2)
     k.h=.012+.130*t
   }
   runs.push({knots,side,upper})
 }
 return runs
}
const verge={edge:width,width:0}
export const curbMargins=()=>strongCurbs().flatMap(({knots,side})=>knots.slice(1).map((b,i)=>
 [knots[i].p,b.p,side,verge,verge,knots[i].h,b.h]))
function curbs(m){
 let seed=13
 for(const {knots,side,upper}of strongCurbs()){
   function at(k,d,h){
     const [x,z]=mix(k.p,k.back,d/width)
     return [x,height(x,z)+k.h+h,z]
   }
   for(let i=1;i<knots.length;i++){
     const A=knots[i-1],B=knots[i]
     const edge=(d,e,y,z,lo,hi)=>stone(m,at(A,d,y),at(B,d,y),at(B,e,z),at(A,e,z),seed,lo,hi,side>0)
     edge(0,.014,-.197,-.026,.237,.488)
     edge(.014,.045,-.026,0,.488,.551)
     edge(.045,.293,0,0,.551,.878)
     edge(.293,.31,0,-.18,.878,.985)
     seed++
   }
   for(const k of upper?[knots.at(-1)]:[knots[0],knots.at(-1)]){
     stone(m,at(k,.045,0),at(k,.293,0),at(k,.31,-.18),at(k,0,-.197),
           seed++,.878,.237,(side>0)===(k===knots[0]))
   }
 }
 for(const p of curbMargins())margin(...p)
}

const A=[35.42962660816211,206.11136832442776,.133],B=[35.6774240452369,207.7226629192455,.133]
const C=[59.65926781919746,199.6050320569245,.133],D=[60.192695893239474,201.14619016792318,.133]
const drive=[[38.294454187727034,211.3444206480177,.049],[40.205545812272966,210.6555793519823,.049]]
const end=(side,v)=>{
 const u=side<0?-9.0337+.403*v:8.056635-.1956*v
 return [48.49+.91563115*u+.40201941*v,203.92-.40201941*u+.91563115*v,.012]
}
export const lips=[-1,1].map(side=>[end(side,-1),end(side,side<0?.96:1)])
export function strongLandings(m,handoff=drive){
 if(handoff.some((p,i)=>p.some((v,j)=>Math.abs(v-drive[i][j])>.00001)))throw Error('Review Strong driveway seam')
 m.frame()
 const walls=new Map()
 function face(a,b,c,slot=-6){
   const pts=[a,b,c]
   if((b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])<0)pts.reverse()
   for(let i=0;i<3;i++){
     const u=pts[i],v=pts[(i+1)%3]
     if(!walls.delete(v+';'+u))walls.set(u+';'+v,[u,v,slot])
   }
   plane(pts,cells=>{
     for(let i=2;i<cells.length;i++){
       const p=cells[0],q=cells[i-1],r=cells[i]
       const det=(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0])
       if(Math.abs(det)<1e-8)continue
       for(const v of det>0?[p,r,q]:[p,q,r]){
         const [x,z]=v
         m.pos.push(...top(v))
         if(slot===-6)m.col.push(slot,(x-48)/3.62,(z-204)/3.62)
         else m.col.push(slot,x/3.17,z/3.17)
       }
     }
   })
 }
 const [[WN,WS],[EN,ES]]=lips
 const NW=[37.626,206.45,.095],SW=[39.185,209.10,.078]
 const NE=[57.61,199.83,.063],SE=[58.15,201.65,.063]
 const J=[36.96,208.24,.101],K=[37.42,209.92,.073]
 const [L,R]=handoff
 face(WN,WS,SW);face(WN,SW,NW)
 face(A,NW,J);face(A,J,B);face(NW,SW,J)
 face(J,K,SW,-28);face(K,L,SW,-28);face(L,R,SW,-28)
 face(WS,SW,R,-28)
 face(EN,ES,SE);face(EN,SE,NE)
 face(NE,C,D);face(NE,D,SE)
 for(const [a,b,slot]of walls.values()){
   if([[A,B],[C,D],[L,R]].some(pair=>pair.includes(a)&&pair.includes(b)))continue
   const cuts=[0,1]
   for(const f of [p=>p[0],p=>p[1],p=>p[0]+p[1]]){
     const u=f(a),v=f(b)
     for(let d=3*Math.ceil((Math.min(u,v)+.00001)/3);d<Math.max(u,v)-.00001;d+=3)
       cuts.push((d-u)/(v-u))
   }
   cuts.sort((u,v)=>u-v)
   for(let i=1;i<cuts.length;i++){
     const p=top(mix(a,b,cuts[i-1])),q=top(mix(a,b,cuts[i]))
     const below=([x,,z])=>[x,height(x,z)-.018,z]
     m.quad(p,q,below(q),below(p),slot===-6?'#938f84':'#595a55')
   }
 }
 curbs(m)
 return m
}
