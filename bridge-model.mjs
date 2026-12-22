// Local coordinates are station, height above pavement and distance right.
// Material channels follow Neighborhood.DecodeSurface. The collision deck
// is a continuous plane, independent of expansion joints and painted details.
import {Model} from '../src/models.js'
import {random} from '../src/geo.js'
import {plan,top} from './bridge-plan.mjs'
export function build(b){
 const {end:E,half:H}=b,L=b.length*.5,W=b.carriageway*.5,rand=random(b.id)
 const m=new Model()
 const stone=-3,walk=-6,asphalt=-2
 const steel='#606965',shade='#363e3d',trim='#abb1a6',white='#e7e2c9',yellow='#e3af28',joint='#413f3a'
 // Break long surfaces only at bends. This keeps the paint and joints on the
 // exact same plane as the running surface with no per-panel height drift.
 const sections=b.trace.filter((v,k)=>!(k%2)).filter(x=>Math.abs(x)<E-.05)
 const box=(a,c,y,Y,v,V,color)=>{
   if(c-a<.0001||V-v<.0001)return
   const n=m.pos.length
   m.box((a+c)*.5,(y+Y)*.5,(v+V)*.5,c-a,Y-y,V-v,typeof color==='number'?'#fff':color)
   if(typeof color!=='number')return
   for(let k=n;k<m.pos.length;k+=9){
     const top=m.pos[k+1]===m.pos[k+4]&&m.pos[k+4]===m.pos[k+7]
     const end=m.pos[k]===m.pos[k+3]&&m.pos[k+3]===m.pos[k+6]
     for(let t=k;t<k+9;t+=3){
       m.col[t]=color
       m.col[t+1]=m.pos[t+(end?2:0)]/(color===walk?2.2:4.56)
       m.col[t+2]=m.pos[t+(top?2:1)]/(color===walk?1.8:4.56)
     }
   }
 }
 const strip=(a,c,y,Y,v,V,color)=>{
   let start=a
   for(const q of sections)if(q>start&&q<c){box(start,q,y,Y,v,V,color);start=q}
   box(start,c,y,Y,v,V,color)
 }
 const rail=(a,c,y,z,h,d,col)=>strip(a,c,y-h*.5,y+h*.5,z-d*.5,z+d*.5,col)
 const pad=(x,y,z,w,h,d,col)=>box(x-w*.5,x+w*.5,y-h*.5,y+h*.5,z-d*.5,z+d*.5,col)
 const stripe=(a,c,v,w,color)=>rail(a,c,.038,v,.003,w,color)
 const pavement=b.motorway?asphalt:stone
 strip(-E,E,-.37,-.046,-H,H,stone)
 strip(-L,L,-.074,.021,-W,W,pavement)
 for(let side of [-1,1]){
    const a=side<0?-E:L,c=side<0?-L:E
    strip(a,c,-.074,.021,-W,W,asphalt)
    for(let j of [-.097,0,.097])pad(side*L+j,.027,0,.064,.009,2*W,Math.abs(j)<.01?joint:'#827d72')
    for(let q of [-1,1])for(let v=0;v<6;v++)
       pad(side*(L-.19),.029,q*(W-.13-v*.34),.05,.009,.062,'#5b5c59')
 }
 // A small amount of slab variation and short repairs informed by the two
 // Route 116 orthophotos. All surface artwork is original.
 if(!b.motorway){
   for(let k=0;k<Math.round(L*.45);k++){
     const a=(rand()*2-1)*(L-3),z=(rand()*2-1)*(W-1.2)
     const length=1+rand()*3.8
     strip(a-length/2,a+length/2,.022,.023+.0001*k,z-.4,z+.45,rand()>.5?-6:-19)
   }
   for(const v of [-.139,.139])stripe(-E,E,v,.123,yellow)
 }else for(let a=-E+2;a<E;a+=12.192)stripe(a,Math.min(E,a+3.048),0,.145,white)
 for(const q of [-1,1]){
   stripe(-E,E,3.48*q,.138,b.motorway&&q<0?yellow:white)
   const curb=q*((H+W)/2)
   rail(-E,E,.073,curb,.228,H-W,walk)
   rail(-E,E,.168,q*(W+.052),.045,.104,'#b6afa1')
   rail(-E,E,.036,q*(W-.076),.007,.15,'#837e73')
   const r=q*(H-.25)
   rail(-E,E,-.244,q*(H+.009),.072,.054,'#756f60')
   rail(-E,E,-.034,q*(H+.028),.095,.098,trim)
   // Rail with a continuous raised base, channel posts, base plates and
   // delineator panels. Motorways use a taller continuous parapet.
   rail(-E,E,b.motorway?.54:.264,r,b.motorway?.74:.174,.374,stone)
   rail(-E,E,1.074,r,.124,.186,steel)
   rail(-E,E,1.136,r,.037,.202,trim)
   if(!b.motorway){
     rail(-E,E,.69,r,.083,.124,steel)
     rail(-E,E,.74,r,.024,.149,trim)
   }
   const count=Math.ceil((2*E-.56)/2.48)
   for(let i=0;i<=count;i++){
     let a=-E+.28+(2*E-.56)*i/count
     pad(a,b.motorway?.936:.72,r,.135,b.motorway?.276:.75,.138,steel)
     if(!b.motorway){
       pad(a,.37,r,.272,.048,.262,shade)
       pad(a,.72,r-q*.07,.161,.694,.016,'#919893')
     }
     if(i%5===0)pad(a,.94,r-q*.096,.122,.111,.045,q<0&&b.motorway?yellow:white)
     if(i===0||i===count){
       pad(a,.65,r,.67,.95,.478,stone)
       pad(a,.83,r,.696,.053,.498,'#888778')
       for(let side of [-1,1])pad(a+side*.34,.86,r,.024,.33,.23,'#ddad49')
     }
   }
   // Precast barrier leading into each corner and flush scupper grates.
   for(let side of [-1,1]){
     const a=side*(L-1.07)
     pad(a,.03,q*(W-.33),.84,.009,.41,shade)
     for(let k=-4;k<=4;k++)pad(a+.09*k,.035,q*(W-.33),.035,.005,.38,'#716d61')
   }
 }
 // Approach rails on the two Hadley spans. W-beam ridges and folded
 // returns stand proud of the posts. The soft verge remains underneath.
 if(b.id===1817||b.id===1824){
   for(let q of [-1,1])for(let side of [-1,1]){
     const v=q*(H-.25)
     const ridge=(d,y,z)=>[side*(E+d),y,v+q*(z+.53*Math.max(0,(d-11)/3))]
     const profile=[[.54,.07],[.612,-.061],[.69,.018],[.765,-.061],[.858,.07]]
     for(let i=0;i<8;i++){
       let a=1.75*i,c=a+1.75
       const [x,,z]=ridge(a,0,.14)
       pad(x,.22,z,.153,1.196,.124,'#787c76')
       pad(x,.704,z-q*.16,.148,.081,.106,shade)
       if(i===1||i===6)pad(x,.91,z-q*.09,.106,.114,.052,white)
       for(let k=1;k<profile.length;k++){
         const p=ridge(a,...profile[k-1]),r=ridge(c,...profile[k-1])
         const s=ridge(c,...profile[k]),t=ridge(a,...profile[k])
         m.quad(p,r,s,t,k%2?trim:steel);m.quad(t,s,r,p,k%2?trim:steel)
       }
     }
     const [x,,z]=ridge(14,0,0)
     pad(x,.65,z,.29,.55,.296,steel)
     for(let k=0;k<3;k++)pad(x+side*.15,.47+.16*k,z,.025,.086,.266,yellow)
   }
 }
 // Plate girders with top and bottom flanges, transverse diaphragms and
 // bearings. Beam depth fits the clearance envelope used by the road test.
 const n=Math.max(4,Math.ceil((H*2-1.55)/2.05))
 for(let k=0;k<=n;k++){
   const v=(k/n-.5)*(2*H-1.54)
   rail(-E,E,-.658,v,.594,.094,steel)
   rail(-E,E,-.41,v,.109,.387,shade)
   rail(-E,E,-.928,v,.106,.42,steel)
   if(!k||k===n)for(let a=-E+1;a<E-1;a+=3.1)pad(a,-.653,v,.053,.482,.331,steel)
 }
 for(let a=-E+4;a<E-3;a+=7.5)pad(a,-.574,0,.136,.392,2*H-1.62,shade)
 for(const a of b.piers){
    pad(a,-1.44,0,1.22,.84,2*H-1.16,stone)
    pad(a,-1.126,0,1.35,.196,2*H-1.07,'#888983')
    for(let j=0;j<=n;j++)pad(a,-.995,(j/n-.5)*(2*H-1.54),.58,.152,.61,shade)
    for(let k of [-1,0,1]){
      const v=k*(H-1.83)
      pad(a,-5.54,v,1.035,7.46,1.186,stone)
      pad(a,-1.95,v,1.094,.384,1.56,'#86857d')
      pad(a,-6.39,v,1.244,1.89,1.398,stone)
    }
 }
 for(let side of [-1,1]){
   let a=side*(E-5.45)
   pad(a,-4.87,0,1.21,9.46,2*H-.27,stone)
   for(let q of [-1,1])pad(a+side*2,-3.76,q*(H-.33),6.95,7.24,.54,stone)
 }
 for(let k=0;k<m.pos.length;k+=3){
   const t=m.pos[k],v=m.pos[k+2],p=plan(b,t,v)
   m.pos[k]=p[0];m.pos[k+1]+=top(b,t);m.pos[k+2]=p[1]
 }
 if(m.pos.length!==m.col.length||m.pos.some(x=>!Number.isFinite(x)))throw Error('bad deck')
 const f=new Float32Array(m.pos.length*2)
 f.set(m.pos);f.set(m.col,m.pos.length)
 return Buffer.from(f.buffer)
}
