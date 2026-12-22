// Original reconstruction of the Strong Street school before redevelopment.
// The folded planes, openings, and the inset doorway share one survey frame.
import {Model} from '../src/models.js'
import {random} from '../src/geo.js'
import {schoolFrame} from './school-sites.mjs'
import survey from '../src/wildwood.json' with {type:'json'}
import front from '../src/wildwood-doors.json' with {type:'json'}
import {height} from './graded-height.mjs'
import {grounds} from './wildwood-grounds.mjs'
const brick='#ff00ff',cement='#0000ff',glass='#ffff00',metal='#bfc0b4',dark='#39322e',shadow='#242323'
const roof='#c6c4bb',stone='#d0c5b0',brown='#5a4036',clay='#805142',milk='#f6eedc'
const colors=['#378058','#235da1','#f7c33b','#be3736']
export function buildWildwood(m){
 const site=schoolFrame('wild'),{x,z,a,world}=site,rng=random(72311),far=new Model()
 const frame=(u=0,v=0,angle=0,y=0)=>{
    const [X,Z]=world(u,v);m.frame(X,y,Z,a+angle)
 }
 const box=(...q)=>m.box(...q)
 let pane=0
 const face=(x,y,z,w,h,c,classroom=false)=>{
   m.quad([x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z],c)
   if(c!==glass)return
   // Negative first component selects the classroom material. The remaining
   // pair identify the pane and distance above the finished floor.
   for(let k=m.col.length-18;k<m.col.length;k+=3){
     // 512+ identifies only classroom lights. Keep entrances and doors on their original key.
     m.col[k]=-5;m.col[k+1]=pane+(classroom?512:0);m.col[k+2]=m.pos[k+1]-m.y
   }
   pane++
 }
 const fold=(u,wing=survey.classrooms)=>{
   const i=wing.profile.findIndex(([t])=>t>=u)
   if(i<0)return wing.profile.at(-1)[1]
   if(!i)return wing.profile[0][1]
   const [l,b]=wing.profile[i-1],[r,t]=wing.profile[i]
   return b+(t-b)*(u-l)/(r-l)
 }
 // The registered footprint is slightly skew to the straight frontage.
 // Only recess its near brick backing behind the existing window assemblies.
 // End transitions sit inside the 254 mm brick fins. Roof edges and the
 // distant shell stay on the survey. The original glass is 128 mm proud.
 const frontage=[[-26.29,-13.75,.13],[-6.04,6.17,.13],[14.18,20.11,-.435],
   [-66.03,-60.3,-.09],[-39.61,-33.98,-.082],[-51.33,-45.62,-.082]]
 function backing(A,B,[l,r,v]){
    const points=[A[0],...[r+.09,r,l,l-.09].filter(u=>u<A[0]&&u>B[0]),B[0]]
    const profile=u=>{
       const t=(u-A[0])/(B[0]-A[0])
       const h=A[1]+t*(B[1]-A[1]),z=A[2]+t*(B[2]-A[2])
       const d=u>=l&&u<=r?v-.076:z
       return [[u,2.9,d],[u,h-.25,d],[u,h,z]]
    }
    for(let j=1;j<points.length;j++){
       const [p,q,rim]=profile(points[j-1]),[b,c,top]=profile(points[j])
       m.quad(p,b,c,q,brick)
       m.quad(q,c,top,rim,brick)
    }
 }
 frame();far.frame(x,0,z,a)
 for(const part of [survey.classrooms,survey.gym,survey.hall]){
   for(const T of part.triangles)for(const model of [m,far])model.tri(...T,roof)
   let ring=[]
   for(const p of part.sides){
     if(p){ring.push(p);continue}
     for(let i=0;i<ring.length;i++){
       const A=ring[i],B=ring[(i+1)%ring.length],dx=B[0]-A[0],dz=B[2]-A[2],len=Math.hypot(dx,dz)
       if(len<.001)continue
       const apron=part===survey.hall||part===survey.gym&&Math.max(A[0],B[0])<20.8
       const pt=([u,y,v],drop=0,d=0)=>[u-dz*d/len,y-drop,v+dx*d/len]
       const wall=(mesh,col)=>mesh.quad([A[0],apron?7.25:2.9,A[2]],[B[0],apron?7.25:2.9,B[2]],B,A,col)
       const bank=part===survey.classrooms&&A[0]>B[0]&&frontage.find(([l,r,v])=>
         A[0]>l&&B[0]<r&&Math.abs(A[2]-v)<.2&&Math.abs(B[2]-v)<.2)
       if(bank)backing(A,B,bank)
       else wall(m,brick)
       wall(far,'#8b513e')
       for(const [t,b,d,color] of [[.016,.234,.146,dark],[-.014,.027,.158,metal],[.22,.257,.147,shadow]]){
          m.quad(pt(A,b,d),pt(B,b,d),pt(B,t,d),pt(A,t,d),color)
          m.quad(pt(A,t,d),pt(B,t,d),pt(B,t),pt(A,t),color)
       }
       m.quad(pt(A,.25),pt(B,.25),pt(B,.25,.147),pt(A,.25,.147),shadow)
       far.quad(pt(A,.2,.03),pt(B,.2,.03),pt(B,0,.03),pt(A,0,.03),dark)
     }
     ring=[]
   }
 }
 // Glazed bays in front of the brick backing. The sloping precast
 // lintels, reveals, aluminum liners and brick fins cast their own shade.
 const floor=3.87
 const matched=new Set()
 function bay(l,r,v,count,back=false,doors=[]){
   const rev=back?1:-1,w=(r-l)/count
   frame((l+r)/2,v,back?0:Math.PI,floor)
   const top=x=>fold((l+r)/2+x*rev)-floor-.265
   for(let i=0;i<=count;i++){
     const x=(i-count*.5)*w,H=top(x)
     box(x,H*.5-.24,.164,.254,H+.48,.392,brick)
     box(x,H-.028,.172,.27,.054,.41,dark)
     if(i===count)break
     const u=x+w*.5,width=w-.265,isDoor=doors.includes(i)
     const panel=(X,h)=>[X,h,.132]
     const s=x+.12,t=x+w-.12
     m.quad(panel(s,2.72),panel(t,2.72),panel(t,top(t)),panel(s,top(s)),rng()>.5?cement:stone)
     box(u,2.725,.177,width,.073,.129,shadow)
     box(u,1.314,.074,width,2.764,.095,dark)
     if(isDoor){
       // Facing the entrance from the drive, school U decreases to the right.
       const center=(l+r)/2+rev*u
       const leaf=!back&&front.leaves.find(p=>p.bayV===v&&Math.abs(p.u-center)<.00001)
       const color=leaf?front.colors[leaf.hue]:['#265a71','#cfab4e','#296a67'][Math.abs(Math.round(l+i))%3]
       if(leaf){
         if(!color||matched.has(leaf))throw Error('Review Wildwood front door at '+center)
         matched.add(leaf)
       }
       box(u,1.066,.128,width-.082,2.157,.068,color)
       face(u,1.545,.166,width*.57,.737,metal)
       face(u,1.545,.172,width*.57-.058,.681,glass)
       face(u,2.427,.13,width-.097,.462,glass)
       box(u,.13,.166,width-.097,.236,.028,metal)
       box(u-width*.37,1.064,.202,.036,.434,.063,metal)
       continue
     }
     box(u,.136,.124,width,.942,.18,cement)
     box(u,.626,.189,width+.018,.106,.255,stone)
     face(u,1.681,.128,width-.086,1.97,glass,true)
     const pane=width-.11,shade=.13+rng()**2*.98
     face(u,2.656-shade*.5,.136,pane,shade,['#84827a','#68645e','#8a887f','#777368'][Math.floor(rng()*4)])
     box(u,2.655-shade,.145,pane,.026,.025,metal)
     for(const side of [-1,1])box(u+side*(width*.5-.038),1.674,.157,.043,2.033,.059,metal)
     for(const Y of [.702,1.26,2.66])box(u,Y,.17,width-.056,.042,.07,brown)
     box(u,1.244,.188,width-.056,.016,.032,metal)
     if(i%3===1)box(u,.967,.147,.043,.506,.05,dark)
   }
 }
 for(const back of [false,true]){
   const v=back?72.38:.13
   bay(-26.29,-13.75,v,8,back,[0,7])
   bay(-6.04,6.17,v,8,back,[0,7])
   bay(14.18,20.11,back?72.37:-.435,4,back,[back?0:3])
   bay(-66.03,-60.3,back?72.37:-.09,3,back)
 }
 bay(-39.61,-33.98,-.082,4,false,[0])
 bay(-51.33,-45.62,-.082,3)
 bay(-51.36,-33.85,72.39,10,true,[2,7])
 if(matched.size!==front.leaves.length)throw Error('Review Wildwood front door coordinates')
 // Entrance. Local X increases to the viewer's right.
 frame(-42.6,1.58,Math.PI,floor)
 box(0,1.645,.053,5.58,3.51,.132,shadow)
 for(let i=0;i<4;i++){
    const u=(i-1.5)*1.043,hand=i%2?1:-1
    box(u,1.077,.148,1.002,2.175,.099,colors[3-i])
    face(u,1.549,.203,.734,.802,metal)
    face(u,1.549,.209,.682,.741,shadow)
    face(u,1.549,.215,.64,.692,glass)
    box(u,.133,.211,.987,.193,.024,'#948e7e')
    const x=u+hand*.417
    for(const y of [.815,1.357])box(x,y,.253,.047,.052,.105,metal)
    m.rod([x,.771,.305],[x,1.398,.305],.026,.026,milk,10)
    box(u,2.192,.19,.999,.06,.095,metal)
    face(u,2.497,.137,.988,.51,glass)
    face(u,2.839,.133,.985,.094,'#563972')
 }
 for(const k of [-1,1]){
   box(k*2.421,1.419,.142,.557,2.862,.083,'#583d75')
   face(k*2.418,1.534,.197,.394,1.147,glass)
   box(k*2.771,1.678,.897,.137,3.487,1.834,brick)
   box(k*2.747,1.66,1.89,.241,3.587,.189,brick)
 }
 box(0,3.229,1.043,5.558,.21,2.116,shadow)
 box(0,3.374,2.036,5.63,.33,.167,brown)
 const r=u=>[u,fold(-42.6-u)-floor-.17,2.134]
 for(const [left,right] of [[-2.801,1.4],[1.4,2.801]]){
    const L=r(left),R=r(right)
    const at=(P,v,y=0)=>[P[0],P[1]+y,v]
    m.quad([left,3.447,2.134],[right,3.447,2.134],R,L,cement)
    m.quad(L,R,at(R,2.134,.167),at(L,2.134,.167),dark)
    m.quad(at(L,2.134,.167),at(R,2.134,.167),at(R,0,.167),at(L,0,.167),roof)
 }
 for(const side of [-1,1]){
    const X=side*2.518
    box(X,1.831,1.812,.281,.426,.034,'#623c67')
    for(let j=0;j<4;j++)box(X,1.954-j*.068,1.838,j?.172:.218,.018,.013,milk)
 }
 for(let i=-4;i<=4;i++){
   m.rod([i*.598,3.06,1.667],[i*.598,3.138,1.667],.05,.044,brown)
   m.ball(i*.598,2.976,1.667,.119,.121,.119,milk,true)
 }
 // Side courts and service yard.
 for(const [X,V,turn,span,count] of [[20.91,11.6,-1,17.4,10],[20.92,59.1,-1,18.6,11],[-89.29,25.3,1,13.7,7],[-66.62,5.8,1,9.92,6],[-66.6,64,1,9.6,5]]){
   frame(X,V,turn*Math.PI*.5,floor)
   for(let i=0;i<count;i++){
     const u=span*((i+.5)/count-.5),w=span/count-.298
     box(u,1.866,.048,w,1.866,.289,dark)
     face(u,1.866,.198,w-.104,1.75,glass,true)
     box(u,.926,.159,w+.062,.127,.31,cement)
     box(u,1.52,.222,w,.067,.056,metal)
     face(u,2.493,.21,w-.123,.427,'#807c73')
   }
 }
 for(const [u,v,ang,b] of [[23.31,24.21,Math.PI,1],[23.57,46.66,0,1],[32.59,35.23,-Math.PI/2,0],[-89.3,39.2,Math.PI/2,1],[-73.3,57.48,0,0]]){
   frame(u,v,ang,height(...world(u,v)))
   box(0,1.13,.03,2.1,2.29,.43,shadow)
   for(const k of [-1,1]){
      box(.494*k,1.067,.26,.952,2.16,.08,'#566765')
      face(.494*k,1.57,.314,.387,.81,glass)
      box(.17*k,.98,.355,.029,.41,.054,metal)
   }
   box(0,2.426,.342,2.486,.126,.977,cement)
   if(b)for(const k of [-1,1]){
     box(k*1.612,3.17,.085,.76,.578,.357,shadow)
     for(let j=-3;j<=3;j++)box(k*1.612,3.17+.069*j,.278,.732,.038,.088,'#716d65')
   }
 }
 // Vent banks and rain leaders on the high gym wall.
 for(const [u,v,angle] of [[26.7,24.23,Math.PI],[26.7,46.61,0],[31.36,29.72,-Math.PI/2],[31.37,41.3,-Math.PI/2]]){
   frame(u,v,angle)
   for(const s of [-1,1]){
      box(s*.598,9.22,.018,1.029,1.18,.288,shadow)
      for(let j=-6;j<=6;j++)box(s*.598,9.22+j*.082,.184,.976,.041,.12,brown)
   }
   box(0,8.612,.103,2.428,.089,.34,stone)
 }
 for(const [u,v] of [[31.34,24.91],[31.55,45.97],[-88.04,57.53],[-66.55,.106],[-66.61,71.31]]){
   frame()
   m.rod([u,3.56,v],[u,u>0?11.39:8.16,v],.073,.073,brown,9)
 }
 frame()
 box(-84.1,7.45,45.8,1.38,6.35,1.45,brick)
 box(-84.1,10.65,45.8,1.54,.17,1.62,cement)
 for(const u of [-30,-10,10])for(const v of [3.16,31.12,67.4]){
   const y=fold(u)
   box(u,y+.213,v,1.18,.49,1.74,'#928d7f')
   box(u,y+.495,v,1.31,.099,1.81,'#ccc8bb')
 }
 grounds(m,site)
 return far
}
