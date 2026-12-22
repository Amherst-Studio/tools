// The irregular 10089 ring incorporates the stair, garage and short link.
// Elevations relative to the west walk. Window schedules, paint, framing,
// weathering and profiles are architectural interpretation, not surveyed.
import roofs from './roofs.json' with {type:'json'}
import footprint from './footprints.json' with {type:'json'}
import {height} from '../../../graded-height.mjs'
import {pane} from '../../../loop-detail.mjs'
const {origin:[X,Z],u:[c,s]}=footprint.frames[10089],F=footprint.features
const yaw=Math.atan2(s,c),Y=height(X-.5*c,Z-.5*s)
const world=(u,v)=>[X+c*u-s*v,Z+s*u+c*v]
const base=(u,v)=>height(...world(u,v))-Y
export const solids10089=()=>[[625.4,1069.3,28,16,yaw,F[10089].xz.slice(0,-1).filter((_,i)=>i!==10&&i!==11).flat()]]
export function home10089(m){
 const ivory='#eee9d9',shadow='#beb9a6',sill='#d6d2c4',coal='#434346',bronze='#594734',lead='#545659'
 const lap=['#afbfbe','#aebcbb','#a9baba','#acbcbb','#b0bfbc','#adbbbb']
 const frame=(u=0,v=0,a=0)=>m.frame(world(u,v)[0],Y,world(u,v)[1],yaw+a*Math.PI/2)
 const box=(...p)=>m.box(...p)
 const rod=(a,b,r,tone=ivory,n=6)=>m.rod(a,b,r,r,tone,n)
 const abc=roofs[10089].planes
 const plane=name=>(u,v)=>{
   const [a,b,c]=abc[name].abc
   return a*u+b*v+c
 }
 function section(...names){
   const cuts=names.map(plane)
   return {cuts,h:(x,z)=>Math.min(...cuts.map(q=>q(x,z)))}
 }
 const main=section('mainNorth','mainSouth')
 const cross=section('crossWest','crossEast')
 const porch=section('porchWest','porchNorth','porchSouth')
 const mud=section('entryEast','entryNorth')
 const wing=section('annexNorth','annexSouth')
 const garage=section('garageWest','garageEast')
 frame()
 // Local facade baseline is tangent to the wall. Wall returns follow the
 // original 26-corner outline, with the three western stair edges open.
 function wall(u,v,x,z,top,trimL=true,trimR=true){
   const width=Math.hypot(x-u,z-v),a=Math.atan2(v-z,u-x)
   if(width<.01)return
   const at=(t,y,d)=>[width/2-t,y,d]
   const l=top(u,v)-.135,r=top(x,z)-.135,base=.52
   m.frame(...[world((u+x)/2,(v+z)/2)[0],Y,world((u+x)/2,(v+z)/2)[1],yaw+a])
   box(0,(base-1.25)/2,-.063,width,base+1.25,.15,'#898579')
   m.quad(at(0,base,0),at(0,l,0),at(width,r,0),at(width,base,0),'#7b8584')
   // Folded clapboard butt and shadow edge, clipped under the true rake.
   const stop=y=>Math.max(0,Math.min(width,width*(y-l)/(r-l)))
   for(let i=0,h=base;h<Math.max(l,r)-.0001;h+=.132,i++){
     const k=h+.132,L=l>h?0:stop(h),R=r>h?width:stop(h)
     const p=(t,y)=>at(t,y,.027-.019*(y-h)/.132)
     const pts=[p(R,h),p(L,h)]
     if(l>h)pts.push(p(0,Math.min(l,k)))
     if(Math.min(l,r)<k&&Math.max(l,r)>k)pts.push(p(stop(k),k))
     if(r>h)pts.push(p(width,Math.min(r,k)))
     for(let j=1;j+1<pts.length;j++)m.tri(pts[0],pts[j],pts[j+1],lap[(i*5+Math.floor(i/3))%lap.length])
     m.quad(at(L,h,.027),at(R,h,.027),at(R,h-.006,.023),at(L,h-.006,.023),'#657373')
   }
   box(0,base+.012,.016,width,.093,.055,sill)
   for(const [x,h,trim]of [[width/2-.046,l,trimL],[-width/2+.046,r,trimR]]){
     if(trim)box(x,(base+h)/2,.024,.126,h-base,.06,ivory)
   }
   rod(at(0,l-.015,.031),at(width,r-.015,.031),.062,sill,4)
 }
 // Divide the wall at its real plane changes, not the gable midpoint.
 function run(a,b,part){
   const delta=(p,q,t)=>p.map((x,i)=>x+t*(q[i]-x))
   let start=0
   const ends=[1]
   for(const l of part.cuts)for(const r of part.cuts){
     const L=l(...a)-r(...a),R=l(...b)-r(...b)
     if(L*R>=0)continue
     const t=L/(L-R),p=delta(a,b,t)
     if(Math.abs(part.h(...p)-l(...p))<.001&&!ends.some(e=>Math.abs(e-t)<.001))ends.push(t)
   }
   for(const end of ends.sort((a,b)=>a-b)){
     wall(...delta(a,b,start),...delta(a,b,end),part.h,start===0,end===1)
     start=end
   }
 }
 const p=F[10089].uv
 for(const [section,sides]of [[garage,[0,1,24,25]],[wing,[3,4,21]],
   [main,[5,15]],[porch,[7,13]],[cross,[16,17]],[mud,[18,19,20]]])
    for(const i of sides)run(p[i],p[i+1],section)
 // The low link meets both walls below their eaves. Continue each
 // side of the annex over the link to close the upper gable.
 run(p[22],p[3],wing)
 run(p[6],p[15],main)
 // Continue the north return to the valley. The two eave heights
 // differ here by 0.41 m, so cutting both at the outer corner opens a gap.
 const delta=v=>cross.h(12.456,v)-main.h(12.456,v)
 const valley=-delta(0)/(delta(0)-delta(-1))
 run([12.456,valley],[12.456,5.86],main)
 run([12.456,5.86],p[5],main)
 run(p[8],p[13],porch)
 run(p[18],[12.456,valley],cross)
 run(p[23],p[24],{h:()=>2.58,cuts:[]})
 run([17.346,3.8712],[17.346,2.508],garage)
 frame()
 // Intersect the planes in each roof and follow each cut with a rake,
 // ridge or metal gutter. A projecting gable terminates at the valley.
 const clip=(poly,cut)=>{
   const pts=[]
   for(let i=0;i<poly.length;i++){
     const a=poly[i],b=poly[(i+1)%poly.length],x=cut(...a),y=cut(...b)
     if(x<=0)pts.push(a)
     if(x*y<0)pts.push(a.map((q,j)=>q+(b[j]-q)*x/(x-y)))
   }
   return pts
 }
 function pitch(part,x,z,X,Z){
    for(const h of part.cuts){
      let q=[[x,z],[x,Z],[X,Z],[X,z]]
      for(const g of part.cuts)if(h!==g)q=clip(q,(u,v)=>h(u,v)-g(u,v))
      if(part===cross)q=clip(q,(u,v)=>main.cuts[0](u,v)-h(u,v))
      if(q.length<3)continue
      const y0=Math.min(...q.map(a=>h(...a)))
      const dx=h(1,0)-h(0,0),dz=h(0,1)-h(0,0),r=Math.hypot(dx,dz)
      const at=([u,v],drop=0)=>[u,h(u,v)-drop,v]
      for(let j=2;j<q.length;j++)for(const [u,v]of [q[0],q[j-1],q[j]]){
        m.pos.push(...m.point(...at([u,v])))
        m.col.push(-10,(dz*u-dx*v)/r/5.68,.04+(h(u,v)-y0)*Math.hypot(1,r)/(r*6.42))
      }
      function bandNorth(left,right){
         m.quad(at(left),at(right),at(right,.173),at(left,.173),ivory)
         const back=p=>[p[0],h(...p)-.173,p[1]+.246]
         m.quad(at(left,.173),at(right,.173),back(right),back(left),shadow)
         rod(at(left,.018),at(right,.018),.032,lead)
         rod(at(left,.075),at(right,.075),.082,sill)
      }
      for(let i=0;i<q.length;i++){
        const A=q[i],B=q[(i+1)%q.length],u=B[0]-A[0],v=B[1]-A[1],len=Math.hypot(u,v)
        if(len<.003)continue
        const outer=Math.abs(u)<.0001&&(Math.abs(A[0]-x)<.0001||Math.abs(A[0]-X)<.0001)||
             Math.abs(v)<.0001&&(Math.abs(A[1]-z)<.0001||Math.abs(A[1]-Z)<.0001)
        if(!outer){
          if(u>0||!u&&v>0||part===cross&&Math.abs(v)>.15&&Math.abs(u)>.08)rod(at(A),at(B),.046,coal,6)
          continue
        }
        // End the main northern gutter where it enters the front gable.
        if(part===main&&Math.abs(A[1]-z)<.00001&&Math.abs(B[1]-z)<.00001){
           const edge=[7.36,z]
           bandNorth(B,edge)
           continue
        }
        m.quad(at(B),at(A),at(A,.173),at(B,.173),ivory)
        const inner=p=>[p[0]+.246*v/len,h(...p)-.173,p[1]-.246*u/len]
        m.quad(at(B,.173),at(A,.173),inner(A),inner(B),shadow)
        rod(at(A,.018),at(B,.018),.032,lead)
        if((dx*v-dz*u)/len>r*.87){
           rod(at(A,.075),at(B,.075),.082,sill)
           for(let j=1;j<len/.95;j++){
             const P=A.map((a,k)=>a+(B[k]-a)*j*.95/len)
             const Q=P.map((a,k)=>a+(B[k]-a)*.036/len)
             rod(at(P,.075),at(Q,.075),.089,lead)
           }
        }
      }
    }
 }
 pitch(main,3.09,-2.22,12.62,5.99)
 pitch(cross,7.18,-3.91,12.585,1.3)
 pitch(garage,17.215,-3.83,25.52,4.03)
 pitch(wing,11.94,-.18,16.97,7.89)
 pitch(porch,1.012,-1.5,3.3,5.33)
 pitch(mud,12.36,-5.19,15.04,-.035)
 // A standing metal apron seals the high back of the small side
 // entry against the lower slope of the east wing.
 const back=-.041,cut=u=>mud.cuts[0](u,back)-mud.cuts[1](u,back)
 const joint=-cut(0)/(cut(1)-cut(0))
 for(const [a,b] of [[12.433,joint],[joint,14.939]]){
   const cap=u=>[u,mud.h(u,back)-.123,back],foot=u=>[u,wing.h(u,back)-.036,back]
   m.quad(foot(a),foot(b),cap(b),cap(a),lead)
   const seam=u=>[u,wing.h(u,back)+.017,back+.016]
   rod(seam(a),seam(b),.035,lead,5)
   for(let k=a+.207;k<b-.01;k+=.282){
     const x=seam(k),y=cap(k)
     if(y[1]>x[1])rod(x,y,.013,shadow,4)
   }
 }
 // Low cricket over the 526 mm link, turned down at the north entry.
 box(17.08,2.492,3.19,.63,.127,1.48,lead)
 pitch({cuts:[(u,v)=>2.61+.069*(v-2.5)]},16.82,2.433,17.345,3.95)
 function sash(u,v,a,y,w=1.025,h=1.535){
   frame(u,v,a)
   box(0,y,.046,w+.174,h+.177,.08,ivory)
   box(0,y,.092,w+.044,h+.043,.033,coal)
   pane(m,0,y,.113,w,h)
   for(const i of [-1,1]){
     box(i*(w/2-.02),y,.119,.044,h,.028,sill)
     for(const j of [-1,1]){
       box(i*w/6,y+j*(h/4+.006),.13,.018,h/2-.019,.026,sill)
     }
     box(0,y+i*h/4,.132,w,.02,.021,sill)
   }
   box(0,y,.135,w+.04,.053,.044,ivory)
   box(0,y+h/2+.088,.11,w+.25,.067,.132,sill)
   box(0,y-h/2-.099,.084,w+.255,.083,.222,ivory)
 }
 // Window group widths vary between the low enclosed gallery, paired
 // north sash and the single western attic light.
 for(const u of [4.39,6.17,8.47,10.95]){
   const v=u<7?-2.072:-3.701
   sash(u,v,2,2.26);sash(u,v,2,5.22,.98,1.42)
 }
 sash(10.12,-3.701,2,7.22,.64,.89)
 for(const u of [4.44,6.58,8.74,10.85]){
   sash(u,5.86,0,2.32);sash(u,5.86,0,5.23,.97,1.39)
 }
 for(const v of [-.01,1.91,3.83]){
   sash(3.253,v,1,5.23,.965,1.413)
   if(v>0)sash(1.187,v,1,2.105,1.197,1.526)
 }
 sash(3.25,1.91,1,7.53,.81,1.054)
 sash(12.456,.483,-1,6.263,.781,1.12)
 sash(12.456,3.64,-1,6.263,.781,1.12)
 frame(12.456,1.94,-1)
 box(0,7.934,.044,.82,.713,.095,ivory)
 for(let j=-3;j<=3;j++)box(0,7.934+.08*j,.114,.683,.053,.063,lead)
 for(const z of [-1.351,5.18])sash(2.197,z,z<0?2:0,2.169,.942,1.408)
 sash(13.662,-5.041,2,1.976,1.06,1.101)
 sash(15.84,-.056,2,2.18,.85,1.366)
 for(const v of [5.12,6.78])sash(16.816,v,-1,2.085,.934,1.306)
 for(const u of [12.8,16.02])sash(u,7.736,0,2.053,.805,1.33)
 for(const v of [-1.3,1.52])sash(25.366,v,-1,1.631,.741,.839)
 for(const u of [20.24,23.96])sash(u,3.871,0,1.561,.812,.882)
 function lantern(x,y){
   box(x,y,.108,.135,.214,.109,bronze)
   box(x,y,.212,.16,.269,.156,'#e4ca95')
   for(const s of [-1,1]){
     box(x,y+s*.145,.212,.212,.035,.202,coal)
     box(x+s*.069,y,.292,.014,.29,.02,coal)
   }
   m.rod([x,y+.151,.21],[x,y+.269,.21],.148,.014,coal,4)
 }
 function door(u,v,a,h,side){
   frame(u,v,a)
   box(0,h+1.079,.061,1.142,2.168,.098,ivory)
   box(0,h+1.035,.116,.987,2.067,.068,'#343838')
   box(0,h+1.039,.163,.917,2.026,.043,'#734934')
   for(const k of [-1,1]){
     box(.212*k,h+.531,.188,.367,.796,.022,'#906449')
     box(.212*k,h+.531,.204,.286,.71,.021,'#70432f')
   }
   box(0,h+1.484,.182,.742,.899,.055,sill)
   pane(m,0,h+1.484,.213,.671,.838)
   for(const i of [-1,1]){
     box(i*.108,h+1.481,.221,.021,.849,.019,sill)
     box(0,h+1.481+i*.137,.221,.682,.019,.019,sill)
   }
   box(0,h-.008,.113,1.152,.052,.26,lead)
   box(0,h+2.202,.113,1.239,.094,.23,sill)
   box(.366*side,h+.987,.223,.063,.226,.032,bronze)
   m.ball(.366*side,h+.993,.269,.041,.042,.041,'#c29b59',true)
   lantern(side*.732,h+1.771)
 }
 door(1.187,0,1,.795,1)
 door(14.895,-3.711,-1,.726,-1)
 door(14.155,7.736,0,.581,1)
 // The double bay faces the 2913 asphalt apron. Raised panels and four
 // frosted fanlights per leaf with a continuous head flashing.
 for(const u of [19.785,23.204]){
   frame(u,-3.633,2)
   box(0,1.116,.054,3.119,2.305,.123,ivory)
   box(0,1.059,.135,2.937,2.188,.055,coal)
   for(let i=0;i<4;i++){
     const y=.258+i*.533
     box(0,y,.164,2.88,.523,.046,sill)
     for(let j=0;j<4;j++){
       const x=(j-1.5)*.71
       box(x,y,.194,.649,.415,.029,ivory)
       if(i!==3)box(x,y,.212,.539,.309,.016,sill)
       else{
         pane(m,x,y,.216,.553,.269)
         box(x,y,.225,.021,.278,.021,ivory)
       }
     }
   }
   box(0,2.283,.132,3.149,.068,.205,sill)
   box(0,-.014,.147,2.91,.071,.127,coal)
 }
 frame(21.48,-3.633,2)
 lantern(0,1.772)
 box(0,3.211,.07,.879,.443,.113,ivory)
 for(let i=-2;i<=2;i++)box(0,3.211+i*.069,.144,.748,.037,.058,lead)
 // Three small landings. The north-east and rear stairs have a slight
 // skew in the landbase. Preserve both pairs of end stations.
 frame()
 function stair(A,B,C,D,count,first,last){
   const mix=(p,q,t)=>p.map((v,k)=>v+(q[k]-v)*t)
   const pos=([u,v],y)=>[u,y,v]
   const at=(t,y,side)=>pos(mix(side?B:A,side?D:C,t),y)
   const rise=i=>first+(last-first)*i/count
   // Keep 320 mm at the top tread. The ordinary character radius is
   // 240 mm, so a contact needs more than that ahead of the wall.
   const depth=Math.min(Math.hypot(C[0]-A[0],C[1]-A[1]),Math.hypot(D[0]-B[0],D[1]-B[1]))
   const station=i=>i===count?1:i*(1-.32/depth)/(count-1)
   for(let i=1;i<=count;i++){
     const a=station(i-1),b=station(i),h=rise(i)
     const q=[at(a,h,0),at(a,h,1),at(b,h,1),at(b,h,0)]
     const [e,f,g]=q
     if((f[0]-e[0])*(g[2]-e[2])-(g[0]-e[0])*(f[2]-e[2])>0)q.reverse()
     for(const k of [0,1,2,2,3,0]){
       const [x,y,z]=q[k]
       m.pos.push(...m.point(x,y,z));m.col.push(-6,x/2.68,z/2.68)
     }
     m.quad(at(a,h,1),at(a,h,0),at(a,i===1?first-.17:rise(i-1),0),at(a,i===1?first-.17:rise(i-1),1),'#8a8378')
     for(const r of [0,1]){
       const t=[at(a,h,r),at(b,h,r),at(b,first-.22,r),at(a,first-.22,r)]
       m.quad(...(r?t:t.reverse()),'#978f81')
     }
   }
   for(const r of [0,1]){
     const on=(t,d)=>{
       const y=rise(1+t*(count-1))+d
       return mix(at(t,y,r),at(t,y,1-r),.046)
     }
     const n=Math.max(3,count+1)
     for(let i=0;i<=n;i++){
       const t=.065+.78*i/n
       rod(on(t,-.128),on(t,.956),i===0||i===n?.033:.014,coal,6)
     }
     rod(on(.042,.954),on(.863,.954),.038,coal)
     rod(on(.065,.284),on(.844,.284),.018,coal)
   }
 }
 const R=F[14148].uv,E=F[14162].uv
 stair(p[11],p[10],p[12],p[9],5,.005,.79)
 stair(E[0],E[1],E[3],E[2],4,.033,.715)
 stair(R[0],R[1],R[3],R[2],6,-.586,.569)
 for(const [u,v,y,dx,dz]of [[3.48,-2.157,6.55,0,-.19],[3.47,5.945,6.38,0,.18],[11.86,5.945,6.38,0,.2],[1.071,4.99,3.27,-.17,0],[25.47,-3.29,2.32,.21,0],[17.241,-3.3,2.32,-.21,0],[16.47,7.824,3.07,0,.18]]){
    const H=base(u,v),pipe='#dedbd1'
    rod([u,y,v],[u,H+.19,v],.042,pipe,8)
    rod([u,H+.19,v],[u+dx,H+.103,v+dz],.043,lead)
    for(const level of [H+.57,y*.89])rod([u,level,v],[u,level+.038,v],.048,shadow)
 }
 m.frame()
 return m
}
