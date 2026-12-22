// 4571 • the high two-storey mass and attached low garage share an eave
// direction but have four independently measured slopes. See survey.py.
import plan from './record.json' with {type:'json'}
import {height} from '../../graded-height.mjs'
import {prepareSurface} from '../../frontage-surfaces.mjs'
export const {record,lot,openings,planes}=plan
const {x,z,yaw,base,parts,outline:P}=record,c=Math.cos(yaw),s=Math.sin(yaw)
export const world=(u,v)=>[x+c*u-s*v,z+s*u+c*v]
export const ground=(u,v)=>height(...world(u,v))-base
const {original:old}=plan.evidence,A=Math.cos(old.yaw),B=Math.sin(old.yaw)
const prior=(u,v)=>[x+A*u-B*v,z+B*u+A*v]
const local=(a,b)=>[(a-x)*A+(b-z)*B,(b-z)*A-(a-x)*B]
// The mailbox, bins, parked car, planting and grain use the original guide
// through the retained outer pavement. Only the 1078 sill end is refitted.
export const guide4571=d=>prior(old.lot.u,old.lot.v+d)
export function grain4571(){
 const q=prepareSurface({...old.lot})
 q.walk=prepareSurface({...q.walk})
 return q
}
export function frontage4571(h){
 if(h.townStructure!==4571)throw Error('Unexpected lot at East Cherry Lane')
 const d=h.drive,line=d.worldLine.map(([a,b,w])=>[...local(a,b),w])
 return {...h,yaw:old.yaw,parts:old.parts,world:prior,local,drive:{...d,
   u:old.lot.u,v:old.lot.v,wing:old.parts[1],line,mail:local(...h.world(...d.mail))}}
}
const [{u:axis,v:front}]=openings
export const entry4571={i:0,l:P[0][0],r:P[7][0],side:0,u:axis,d:front,
 base:world(axis,front),step:world(axis,4.897),depth:4.897-front}
export const stairs4571=[[4.657,4.897,.085],[4.417,4.657,.216],[4.177,4.417,.348],[front,4.177,.480]]
 .map(row=>[axis-.66,axis+.66,...row])
export function solids4571(){
 const U=P.map(p=>p[0]),V=P.map(p=>p[1])
 const l=Math.min(...U),r=Math.max(...U),t=Math.min(...V),b=Math.max(...V)
 return [[...world((l+r)/2,(t+b)/2),r-l+.004,b-t+.004,yaw,record.worldRing.flat()],
  ...[-.59,.59].map(offset=>[...world(axis+offset,4.255),.138,1.01,yaw,[]])]
}
export const roof4571=(i,v)=>Math.min(...planes[i].map(([a,b])=>a*v+b))

const fascia='#e1dcca', soffit='#c2bdaf', reveal='#716f65', foundation='#88847c',lip='#696962'
const plank=.151,bed=-2.60,overhang=.235,overrake=.205
function clip(poly,test){
 const points=[]
 for(let j=0;j<poly.length;j++){
   const a=poly[j],b=poly[(j+1)%poly.length],da=test(a),db=test(b)
   if(da>=0)points.push(a)
   if(da*db<0)points.push(a.map((v,i)=>v+(b[i]-v)*da/(da-db)))
 }
 return points
}
export function home4571(m,detail=true){
 m.frame(x,base,z,yaw)
 function texture(p,slot,map){
   for(let j=2;j<p.length;j++)for(const q of [p[0],p[j-1],p[j]]){
     m.pos.push(...m.point(...q));m.col.push(slot,...map(q))
   }
 }
 const roof=(i,v)=>roof4571(i,v)
 for(const [i,[l,t,r,b,,peak]] of parts.entries()){
   const left=i?P[3][0]:l-overrake,right=r+overrake
   for(const [side,edge] of [[0,t-overhang],[1,b+overhang]]){
     const y=roof(i,edge),rise=roof(i,peak)
     const hi=[[left,rise,peak],[left,y,edge],[right,y,edge],[right,rise,peak]]
     if(side===0)hi.reverse()
     texture(hi,-10,([u,,v])=>[u/5.68,(v-peak)*Math.hypot(1,planes[i][side][0])/6.42])
     // A thin casting and underside close the soffit without drawing a
     // duplicate end face inside the high wing.
     const lo=hi.map(([u,h,v])=>[u,h-.14,v])
     m.quad(...[...lo].reverse(),soffit)
     for(let k=0;k<4;k++){
       const j=(k+1)%4
       if(hi[k][2]===peak&&hi[j][2]===peak)continue
       if(i&&hi[k][0]===left&&hi[j][0]===left)continue
       m.quad(lo[k],lo[j],hi[j],hi[k],fascia)
       if(detail&&hi[k][0]===hi[j][0]){
         const sign=hi[k][0]===left?-1:1
         const trim=([u,h,v],d)=>[u+sign*d,h-.025,v]
         m.rod(trim(hi[k],.007),trim(hi[j],.007),.018,.018,'#777771',6)
       }
     }
   }
 }
 // Facade tangent runs left to right as seen from outside. UV holes
 // are in the measured wall plane, with full-depth jambs behind every sash.
 function wall(i,point,L,R,out,top,breaks=[],bottom=()=>bed){
   const plinth=i?.21:.36,from=point(0),to=point(1)
   const to3=([s,h],d=0)=>{const [u,v]=point(s);return [u+d*out[0],h,v+d*out[1]]}
   const holes=[]
   for(const o of openings){
     if(Math.abs(-Math.sin(o.a)-out[0])+Math.abs(Math.cos(o.a)-out[1])>.0001)continue
     const s=(o.u-from[0])*(to[0]-from[0])+(o.v-from[1])*(to[1]-from[1])
     if(Math.hypot(point(s)[0]-o.u,point(s)[1]-o.v)>.001||s<L||s>R)continue
     if(o.y+o.h>Math.min(top(s-o.w/2),top(s+o.w/2))||s-o.w/2<L||s+o.w/2>R)throw Error('Opening beyond east wall')
     const a=s-o.w/2,b=s+o.w/2,t=o.y+o.h
     holes.push([a,b,o.y,t])
     const q=[[a,o.y],[b,o.y],[b,t],[a,t]]
     for(let k=0;k<4;k++){
       const p=q[k],r=q[(k+1)%4]
       m.quad(to3(p,.020),to3(r,.020),to3(r,-.163),to3(p,-.163),reveal)
     }
     m.quad(...q.map(p=>to3(p,-.167)),'#29292a')
   }
   count+=holes.length
   const coords=[L,R,...breaks,...holes.flatMap(h=>h.slice(0,2))].sort((a,b)=>a-b)
   function paint(poly,h,low){
     for(let k=2;k<poly.length;k++){
       const [a,b,c]=[poly[0],poly[k-1],poly[k]]
       if((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])<1e-7)continue
       const ps=[a,b,c].map(q=>to3(q,!detail||low?0:.020*(1-(q[1]-h)/plank)))
       if(low)m.tri(...ps,foundation)
       else texture(ps,-1,([u,y,v])=>[(1.5+((u-from[0])*(to[0]-from[0])+(v-from[1])*(to[1]-from[1])-(L+R)*.5)/18.8)/4,
                                         (1.52+(y-plinth)*.045)/4])
     }
   }
   for(let n=1;n<coords.length;n++){
     const l=coords[n-1],r=coords[n],mid=(l+r)/2
     if(r-l<.00002)continue
     const poly=[[l,bottom(l)],[r,bottom(r)],[r,top(r)],[l,top(l)]]
     const blank=holes.filter(([a,b])=>mid>a&&mid<b).sort((a,b)=>a[2]-b[2])
     for(let j=0;j<=blank.length;j++){
       const q=j?blank[j-1][3]:bed,end=j<blank.length?blank[j][2]:Math.max(top(l),top(r))
       const within=clip(clip(poly,([,y])=>y-q),([,y])=>end-y)
       if(!within.length)continue
       if(q<plinth)paint(clip(within,([,y])=>plinth-y),0,true)
       if(!detail){paint(clip(within,([,y])=>y-plinth));continue}
       for(let k=Math.max(0,Math.floor((q-plinth)/plank));plinth+k*plank<end;k++){
         const h=plinth+k*plank
         const board=clip(clip(within,([,y])=>y-h),([,y])=>h+plank-y)
         if(!board.length)continue
         paint(board,h)
         for(let t=0;t<board.length;t++){
           const p=board[t],b=board[(t+1)%board.length]
           if(b[0]-p[0]>.0002&&Math.abs(p[1]-h)+Math.abs(b[1]-h)<.00001)
             m.quad(to3(p),to3(b),to3(b,.020),to3(p,.020),lip)
         }
       }
     }
   }
 }
 let count=0
 for(let i=0;i<2;i++){
   const [l,t,r,b,,peak]=parts[i]
   wall(i,s=>[s,b],l,r,[0,1],()=>roof(i,b+overhang)-.14)
   wall(i,s=>[-s,t],i?-r:-P[2][0],i?-P[3][0]:-l,[0,-1],()=>roof(i,t-overhang)-.14)
   if(!i)wall(i,s=>[l,s],t,b,[-1,0],v=>roof(i,v)-.14,[peak])
   if(i)wall(i,s=>[r,-s],-b,-t,[1,0],s=>roof(i,-s)-.14,[-peak])
 }
 // The front and rear of the high gable terminate on different offsets.
 // The small change in plan disappears behind the lower garage roof.
 const [,t,,b,,p]=parts[0], [,gt,,gb,,gp]=parts[1]
 const back=P[2][0],frontEnd=P[7][0]
 const high=q=>roof(0,-q)-.14
 wall(0,q=>[frontEnd,-q],-b,-gb,[1,0],high)
 wall(0,q=>[back,-q],-gt,-t,[1,0],high)
 wall(0,q=>[back+(frontEnd-back)*(-q-gt)/(gb-gt),-q],-gb,-gt,[1,0],high,[-p,-gp],s=>roof(1,-s)-.146)
 if(count!==openings.length)throw Error('Missing east opening '+count)
 for(const [l,r,t,b,h] of stairs4571){
   const q=[[l,h,t],[l,h,b],[r,h,b],[r,h,t]]
   texture(q,-30,([u,,v])=>[u/2.41,v/2.41])
   for(let k=0;k<3;k++){
     const [a,c]=[q[k],q[k+1]],low=([u,,v])=>[u,bed,v]
     const down=([u,,v])=>[u,h-.053,v]
     m.quad(low(a),low(c),down(c),down(a),foundation)
     m.quad(down(a),down(c),c,a,'#beb8ae')
   }
 }
 m.frame()
 return {entry:entry4571,solid:parts,paint:9}
}
