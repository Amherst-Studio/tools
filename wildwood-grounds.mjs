// The survey supplies the median, entrance-loop markings and flag placement.
// Preserve the interpreted service lot, building and schoolyard independently.
import {raised,plane} from './site-tools.mjs'
import {height} from './graded-height.mjs'
import {wildEntranceLights} from './school-sites.mjs'
import {buildWildwoodIsland} from './wildwood-island.mjs'
import {paint as loopPaint} from './wildwood/paint.mjs'
import {buildTables} from './wildwood/tables.mjs'
import {westRacks} from './wildwood/pad.mjs'
import {wildwoodFlag} from './wildwood-flag.mjs'
import packet from '../src/wildwood-parking.json' with {type:'json'}
import {rows,marker} from './wildwood-parking.mjs'
const white='#dddace',concrete='#0000ff',silver='#b8b5aa',ink='#342f30',gilt='#f2cd6c',paint='#b9b8b1'
const red='#9a4334',steel='#707675',pi=Math.PI
export function grounds(m,{world,a}){
 const grade=(u,v)=>height(...world(u,v))
 function place(u,v,turn=0){
    const [x,z]=world(u,v)
    m.frame(x,height(x,z),z,a+turn)
 }
 const box=(...v)=>m.box(...v),beam=(p,q,w,c=steel,n=7)=>m.rod(p,q,w,w,c,n)
 function patch(p,col,h){
   m.frame()
   plane(p.map(([u,v])=>world(u,v)),cell=>{
      const points=cell.map(([x,z])=>[x,height(x,z)+h,z])
      for(let i=1;i+1<points.length;i++){
        const a=points[0],b=points[i],c=points[i+1]
        const cross=(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0])
        if(cross>1e-7)m.tri(a,c,b,col)
        if(cross< -1e-7)m.tri(a,b,c,col)
      }
   })
 }
 const pad=(l,t,r,b,c,h)=>patch([[l,t],[l,b],[r,b],[r,t]],c,h)
 function line(x,z,u,v,w=.115,col=white,h=.023){
   const f=w*.5/Math.hypot(u-x,v-z),dx=(z-v)*f,dz=(u-x)*f
   patch([[x+dx,z+dz],[u+dx,v+dz],[u-dx,v-dz],[x-dx,z-dz]],col,h)
 }
 function curb(x,z,u,v,h=.13){
   line(x,z,u,v,.18,concrete,h)
   const n=Math.ceil(Math.hypot(u-x,v-z)),a=(u-x)/n,b=(v-z)/n
   const end=(i,h)=>[...world(x+i*a,z+i*b),grade(x+i*a,z+i*b)+h]
   const pt=(i,h)=>{const [x,z,y]=end(i,h);return [x,y,z]}
   for(let i=0;i<n;i++)m.quad(pt(i,-.055),pt(i,h),pt(i+1,h),pt(i+1,-.055),'#9b927e')
 }
 function walk(l,t,r,b,step=2.32,start=l+step){
   pad(l,t,r,b,concrete,.098)
   for(let j=start;j<r;j+=step)line(j,t,j,b,.026,'#948d7d',.105)
   for(let j=t+step;j<b;j+=step)line(l,j,r,j,.025,'#948d7d',.105)
   curb(l,t,r,t)
 }
 // The two exterior panels retain the original joints. The central 7.16 m
 // and the full run to the inset doors are walkable mesh in world cell 0,1.
 // The crossing and landing replace the former continuous curb lines.
 walk(-66.62,-9.43,-46.24,-6.18,2.14)
 walk(-39.08,-9.43,20.4,-6.18,2.14,-66.62+13*2.14)
 for(const u of [-30.1,-10,10.1]){
   pad(u-5.57,-6.18,u+5.57,-2.47,concrete,.093)
   for(const s of [-1,1])pad(u+s*4.57-.91,-2.47,u+s*4.57+.91,.03,concrete,.093)
   for(let j=-2;j<=2;j++)line(u+j*1.89,-6.18,u+j*1.89,-2.48,.023,steel,.098)
 }
 buildWildwoodIsland(m,{world})
 loopPaint(m,{world})
 for(const row of rows.slice(4))for(let i=0;i<=row[2];i++)line(...marker(row,i),.107)
 for(const [x,z,f] of [[-121,36,1],[-117.65,36,-1],[-100.12,47,-1]]){
   line(x,z-f*1.36,x,z+f*1.22,.263)
   for(const s of [-1,1])line(x,z+f*1.25,x+s*.55,z+.21*f,.305)
 }
 // The faint splitter and hatched pocket beside the west service lane.
 line(-119.68,13.52,-118.78,51.83,.112,paint)
 line(-100.21,15.06,-99.57,41.12,.103,paint)
 line(-99.57,41.12,-97.7,49.42,.113,paint)
 for(let i=0;i<5;i++)line(-95.76+i*.917,13.92,-94.78+i*.917,15.55,.145)
 line(-96,13.92,-91.93,13.92,.124);line(-94.83,15.55,-90.92,15.55,.123)
 for(const u of [-47.35,-37.91])pad(u-.98,-6.13,u+.91,-1.18,'#564333',.03)
 // 2015 electrical report L#49218 p.4. Nominal 15 ft walkway and
 // 30 ft lot poles. The housings are original, unlit interpretations.
 for(const [,u,v,type] of wildEntranceLights){
   place(u,v)
   const lot=type==='lot',top=(lot?30:15)*.3048
   const foot=lot ? .25 : .21,stem=lot ? .09 : .065
   const ring=(lo,hi,r,s,col)=>m.rod([0,lo,0],[0,hi,0],r,s,col,lot?12:16)
   // Overlap the graded soil and the raised apron. Bevel the shoe into
   // the pole to avoid open ends when seen from the adjacent slope.
   ring(-.11,.247,foot,foot-.009,concrete)
   ring(.247,.27,foot-.009,stem+.044,'#978f81')
   ring(.27,.304,stem+.044,stem+.044,steel)
   ring(.304,.32,stem+.044,stem,silver)
   if(lot){
     // Project over the parked cars, along local +V toward the school.
     ring(.32,top-.168,stem,.064,'#787777')
     box(0,top-.117,0,.153,.122,.157,steel)
     box(0,top-.132,.35,.087,.087,.585,steel)
     box(0,top-.092,.89,.477,.184,.717,'#504c49')
     box(0,top-.193,.89,.441,.019,.678,ink)
     box(0,top-.218,.89,.393,.035,.628,'#d4d2c5')
   }else{
     // Narrow pedestal, flared opal bowl, projecting cap and rain shed.
     ring(.32,top-.635,stem,.048,white)
     ring(top-.635,top-.612,.048,.108,steel)
     ring(top-.612,top-.344,.108,.139,silver)
     ring(top-.344,top-.311,.139,.168,ink)
     ring(top-.311,top-.147,.168,.385,'#ede9d9')
     ring(top-.147,top-.14,.385,.441,steel)
     ring(top-.14,top-.088,.441,.441,silver)
     ring(top-.088,top-.017,.441,.076,'#a2a097')
     ring(top-.017,top,.076,0,steel)
   }
 }
 place(-49.37,-5.387)
 for(const s of [-1,1])box(s*.629,.178,0,.27,.537,.418,concrete)
 box(0,.521,0,2.108,.172,.61,concrete);box(0,.5,-.31,.323,.091,.024,ink)
 for(const u of [-20.42,0,16.83]){
    place(u,-5.58)
    for(const s of [-1,1]){
       box(s*.73,.217,0,.088,.535,.482,ink)
       beam([s*.73,.477,.21],[s*.73,.978,.282],.037,ink)
    }
    for(let j=-2;j<=2;j++)box(0,.494,j*.105,2,.063,.088,red)
    for(let j=0;j<3;j++)box(0,.676+j*.135,.224+j*.016,2,.111,.058,red)
 }
 place(-2.9,-4.73)
 beam([0,-.08,0],[0,.774,0],.111,red,12)
 beam([-.219,.523,0],[.219,.523,0],.084,red,12)
 for(const y of [.19,.719])beam([0,y,0],[0,y+.053,0],.14,red,12)
 m.ball(0,.793,0,.136,.129,.135,gilt,true)
 // Sectional plank sign on the approach from Strong Street.
 place(-34,-56.35,pi)
 const purple='#432456'
 for(const s of [-1,1]){
   box(s*2.31,1.01,0,.161,2.37,.162,white)
   box(s*2.31,2.21,0,.22,.104,.22,purple)
   m.rod([s*2.31,2.261,0],[s*2.31,2.384,0],.149,0,purple,4)
 }
 box(0,1.516,0,4.49,1.018,.153,purple)
 for(const s of [-1,1]){
   box(0,1.516+s*.434,0,4.351,.028,.185,gilt)
   box(s*2.149,1.516,0,.032,.866,.185,gilt)
 }
 raised(m,'WILDWOOD SCHOOL',0,1.373,.086,3.99,.294,gilt,57)
 wildwoodFlag(m,{world,a},packet,.104)
 westRacks(m,{world,a})
 buildTables(m,{world,a})
 function circle(x,z,r,c=paint,w=.085){
   for(let k=0;k<32;k++){
     const p=i=>[x+r*Math.cos(i*pi/16),z+r*Math.sin(i*pi/16)]
     line(...p(k),...p(k+1),w,c,.028)
   }
 }
 for(const z of [10.32,61.35]){
   const x=28.23
   for(const s of [-1,1]){
     const end=z+s*10.78
     line(x-6.12,end,x+6.12,end,.084,paint)
     line(x+s*6.12,z-10.78,x+s*6.12,z+10.78,.084,paint)
     for(const t of [-1,1])line(x+1.75*t,end,x+1.75*t,end-s*5.22,.074,paint)
     line(x-1.75,end-s*5.22,x+1.75,end-s*5.22,.079,paint)
     circle(x,end-s*5.22,1.74)
     place(x,end,s===1?pi:0)
     beam([0,-.09,-1],[0,3.44,-1],.077,steel,10)
     beam([0,3.39,-1],[0,3.39,1.23],.056)
     beam([0,2.36,-1],[0,3.39,.27],.042)
     box(0,3.53,1.23,1.72,1.067,.066,'#e4e2d8')
     for(const k of [-1,1]){
       box(k*.305,3.315,1.271,.043,.487,.019,ink)
       box(0,3.315+.222*k,1.271,.616,.042,.019,ink)
     }
     box(0,3.049,1.34,.157,.049,.18,red)
     const hoop=(k,t)=>[Math.cos(k*pi/8)*(.232-t*.08),3.05-t*.383,1.675+Math.sin(k*pi/8)*(.232-t*.08)]
     for(let i=0;i<16;i++){
        beam(hoop(i,0),hoop(i+1,0),.018,'#c85734')
        beam(hoop(i,0),hoop(i+2,1),.005,silver,3)
        beam(hoop(i,0),hoop(i-2,1),.005,silver,3)
     }
   }
   line(x-6.12,z,x+6.12,z,.084,paint)
   circle(x,z,1.74)
 }
 // Timber borders and staggered chips, with low-wear edges.
 const wood='#95664a',pine='#b58a61',cedar='#795139'
 for(const [l,t,r,b] of [[-10,83.66,13.46,100.53],[-84.3,81.4,-58.44,102.58]]){
    pad(l,t,r,b,'#ff0000',.047)
    for(const [x,z,X,Z] of [[l,t,r,t],[r,t,r,b],[r,b,l,b],[l,b,l,t]]){
       const n=Math.ceil(Math.hypot(X-x,Z-z)/.82)
       const point=(i,h)=>{
         const u=x+(X-x)*i/n,v=z+(Z-z)*i/n
         return [u,grade(u,v)+h,v]
       }
       line(x,z,X,Z,.18,wood,.141)
       for(const s of [-.089,.089]){
         const normal=Math.atan2(Z-z,X-x)
         const [U,V]=world(0,0)
         m.frame(U,0,V,a)
         const P=(i,h)=>{
            const [u,y,v]=point(i,h)
            return [u-s*Math.sin(normal),y,v+s*Math.cos(normal)]
         }
         for(let i=0;i<n;i++){
            const j=s>0?i:i+1,k=s>0?i+1:i
            m.quad(P(j,-.054),P(k,-.054),P(k,.141),P(j,.141),cedar)
         }
       }
    }
 }
 // Two lines of play equipment in the sand lot, including six belt seats.
 for(const [u,n] of [[9.25,6],[-5.52,4]]){
   place(u,91.87,pi/2)
   const gap=1.885,start=-gap*n/2
   beam([start,3.08,0],[-start,3.08,0],.077,red,10)
   for(let i=0;i<=n;i+=2)for(const side of [-1,1]){
     const x=start+gap*i
     beam([x,-.65,side*1.57],[x,3.08,0],.063,steel,9)
     beam([x,1.77,side*.576],[x,1.77,0],.037,red)
   }
   for(let i=0;i<n;i++){
     const x=start+gap*(i+.5)
     for(let s of [-1,1])beam([x+s*.265,.634,0],[x+s*.368,3.08,0],.013,ink,5)
     const belt=(j,d)=>[x+j*.066,.509+.0078*j*j,d]
     for(let k=-4;k<4;k++)m.quad(belt(k,-.144),belt(k,.144),belt(k+1,.144),belt(k+1,-.144),ink)
   }
 }
 // The timber play structure is an original interpretation of the
 // historical yard. Rails, slides, platforms and climbing frames are separate.
 place(-72.6,91.93)
 function fort(x,z,H,peak){
   for(let i=0;i<13;i++)box(x-1.02+i*.17,H,z,.163,.13,2.22,i%2?pine:wood)
   for(const s of [-1,1])for(const k of [-1,1]){
     box(x+s*1.073,H/2+.491,z+k*1.073,.157,H+1.948,.157,cedar)
     box(x+s*1.073,H+1.466,z+k*1.073,.192,.095,.192,pine)
   }
   for(const s of [-1,1])for(let j=-5;j<=5;j++){
     if(s===1&&Math.abs(j)<3)continue
     box(x+j*.182,H+.486,z+s*1.08,.137,.932,.077,j%3?wood:pine)
   }
   for(const s of [-1,1])box(x,H+.971,z+s*1.08,2.32,.101,.128,wood)
   if(peak){
     for(let j=0;j<4;j++){
       const p=i=>[x+1.42*(i===0||i===3?1:-1),H+1.396,z+1.42*(i<2?1:-1)]
       m.tri(p(j),[x,H+2.72,z],p((j+1)%4),j%2?'#4f6960':'#496056')
     }
   }
 }
 for(const [u,v,h,t] of [[-5,0,1.62,1],[0,0,1.62,0],[5,0,1.62,1],[5,4,1.07,0]])fort(u,v,h,t)
 for(const x of [-2.5,2.5])for(let i=-6;i<=6;i++){
    const u=x+.217*i,y=1.386+i*i*.0057
    box(u,y,0,.202,.119,1.327,pine)
    for(const s of [-1,1]){
      box(u,y+.535,s*.62,.061,1.113,.074,wood)
      box(u,y+1.095,s*.62,.226,.07,.093,cedar)
    }
 }
 for(let i=0;i<11;i++){
    const x=-6.24-.266*i,y=1.511-i*.126
    box(x,y,0,.29,.094,1.426,wood)
    box(x+.13,y-.094,0,.046,.138,1.426,cedar)
    for(const side of [-1,1])if(i%2===0){
      box(x,(y+.47)/2,side*.694,.104,y+1.331,.11,wood)
      if(i<10)beam([x,y+.882,side*.694],[x-.532,y+.63,side*.694],.071,pine,8)
    }
 }
 for(const x of [-5,0])for(const s of [-1,1]){
    box(x+.39*s,-.118,5.29,.083,.751,.114,steel)
    box(x+.39*s,.262,3.42,.102,1.05,.092,steel)
 }
 for(const u of [-5,0,5]){
   const z=u===5?4:0,h=u===5?1.07:1.62
   for(let i=-4;i<=4;i++)box(u+i*.214,h*.49,z-1.024,.18,h+.06,.091,i%2?cedar:wood)
 }
 for(const u of [-5,0]){
   const slide=(t,x)=>[u+x,1.626-1.453*(3*t*t-2*t*t*t),1.1+4.42*t]
   for(let j=0;j<18;j++){
     const l=j/18,r=(j+1)/18
     m.quad(slide(l,-.451),slide(r,-.451),slide(r,.451),slide(l,.451),u?steel:'#537972')
     for(const s of [-.461,.461])beam(slide(l,s),slide(r,s),.079,u?red:pine)
   }
 }
 for(let j=0;j<5;j++)box(5,1.57-j*.111,1.22+j*.36,1.184,.099,.351,pine)
 for(const u of [-26,30]){
   place(u,124,pi/2)
   for(const s of [-1,1]){
      beam([s*3.12,-.35,0],[s*3.12,2.21,0],.057,white)
      beam([s*3.12,.017,1.9],[s*3.12,2.21,0],.036,white)
   }
   beam([-3.12,2.21,0],[3.12,2.21,0],.06,white)
 }
}
