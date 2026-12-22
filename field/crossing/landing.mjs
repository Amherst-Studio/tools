// Wildwood Driveway 33+64. Registered SWALK 7437 and 7330 are tied to
// the project-606229 ramp widths and transition lengths. The 3 m world
// grade supplies the table. All local lifts are game surface offsets.
import {warningSurface} from './warning.mjs'
import target from './target.json' with {type:'json'}
import {height} from '../../graded-height.mjs'
import {plane} from '../../site-tools.mjs'
const {centerXZ,tangent,normal,lengthM,drawing}=target
const lerp=(a,b,t)=>a.map((x,i)=>x+t*(b[i]-x))
export function rampSpec(side){
 if(side!==1&&side!==-1)throw Error('Wildwood approach must be -1 west or 1 east')
 const p=side<0?drawing.westRamp8:drawing.eastRamp7
 return {width:p.openingFt*.3048,length:p.transitionFt*.3048}
}
const stations=side=>[[0,.012],[.762,.014],[1.22,side<0?.025:.017],
                      [rampSpec(side).length,side<0?.039:.019]]
function surface(side,s,v){
 const u=side*(lengthM/2+.045+s)
 const [x,z]=centerXZ.map((p,i)=>p+u*tangent[i]+v*normal[i])
 const stops=stations(side),k=stops.findIndex(([a],i)=>i>0&&s<=a+1e-8)
 if(k<1||s<-.00001)throw Error('Point outside Wildwood ramp length')
 const [a,h]=stops[k-1],[b,t]=stops[k]
 return [x,z,h+(t-h)*(s-a)/(b-a)]
}
const contact=([x,z,h])=>[x,height(x,z)+h,z]
export const rampPoint=(side,s,v)=>contact(surface(side,s,v))

// End section of the retained drive, before the former painted overlap.
// Check the station as supplied by ribbon() before changing either join.
const end=[[33.66853473562437,305.06934810803546,.057],
           [35.651465264375624,305.3306518919645,.057]]
export function landings(m,entry=end){
 if(entry.some((a,i)=>a.some((v,j)=>Math.abs(v-end[i][j])>1e-6)))
   throw Error('Review Wildwood driveway handoff')
 m.frame()
 function pave(poly,slot){
   plane(poly,cell=>{
     for(let i=2;i<cell.length;i++){
       const a=cell[0],b=cell[i-1],c=cell[i]
       const d=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
       if(Math.abs(d)<1e-10)continue
       for(const p of d<0?[a,b,c]:[a,c,b]){
         const [x,z]=p
         m.pos.push(...contact(p))
         if(slot===-6)m.col.push(slot,(x-90)/3.62,(z-300)/3.62)
         else if(slot===-28)m.col.push(slot,x/3.17,z/3.17)
         else m.col.push(slot,(.8*x+.6*z)/4.75,(.8*z-.6*x)/4.75)
       }
     }
   })
 }
 // Seal only exterior edges and include all actual terrain breaks.
 function edge(a,b,fill='#a09c90'){
   const cuts=[0,1]
   for(const f of [p=>p[0],p=>p[1],p=>p[0]+p[1]]){
     const u=f(a),v=f(b)
     for(let t=3*Math.ceil((Math.min(u,v)+.00001)/3);t<Math.max(u,v)-.00001;t+=3)cuts.push((t-u)/(v-u))
   }
   cuts.sort((a,b)=>a-b)
   const down=([x,,z])=>[x,height(x,z)-.018,z]
   for(let i=1;i<cuts.length;i++){
     const A=contact(lerp(a,b,cuts[i-1])),B=contact(lerp(a,b,cuts[i]))
     if(Math.hypot(B[0]-A[0],B[2]-A[2])>.00004)m.quad(A,B,down(B),down(A),fill)
   }
 }
 for(const side of [-1,1]){
   const west=side<0,w=rampSpec(side).width/2
   const rows=stations(side).map(([s])=>[surface(side,s,-w),surface(side,s,w)])
   for(let i=1;i<rows.length;i++){
     const [A,B]=rows[i-1],[C,D]=rows[i]
     pave([A,B,D,C],-6)
     if(!west)edge(A,C)
     else if(i<rows.length-1)edge(C,A)
     if(west)edge(B,D)
     else edge(D,B)
   }
   if(west)edge(...rows[0])
   else edge(rows[0][1],rows[0][0])
   const [N,S]=rows.at(-1)
   if(west){
     // The turn from 7437 is wider than the old short rectangular end.
     // Blend its existing western margin into a full-depth turning pad.
     const [A,B]=entry,C=rows[2][0],D=[33.16,308.082,.046]
     for(const tri of [[A,B,C],[A,C,N],[A,N,D],[D,N,S]])pave(tri,-28)
     for(const [u,v]of [[B,C],[S,D],[D,A]])edge(u,v,'#62605a')
   }else{
     // Keep all measured 7330 stations, even its skewed approach edge.
     const [A,B]=target.joins.retainedEastTipXZ.map(p=>[...p,.012])
     pave([N,A,B],-32);pave([N,B,S],-32)
     edge(N,A,'#595a55');edge(B,S,'#595a55')
   }
   warningSurface(m,side,{rampPoint,rampSpec,plane})
 }
 return m
}
