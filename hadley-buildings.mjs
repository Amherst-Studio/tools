// Hampshire Mall, Route 9. Site dimensions in metres. Storefront treatments,
// signs and roof equipment are original interpretations of the reference set.
import * as T from 'three'
import {Model} from '../src/models.js'
import {raised} from './site-tools.mjs'
import {world,grade,wings,X,Z,A} from './hadley-frame.mjs'

const brick='#ff00ff',cement='#0000ff',glass='#ffff00',tile='#be7656'
const dark='#302c2c',charcoal='#433d38',steel='#7b7b75',cream='#e0c9aa',alum='#a4a09a'
const white='#fffbed',red='#d52022',green='#124439',mortar='#b7a288',sand='#d3b597',blue='#234881'
const pi=Math.PI
export function buildings(){
 const m=new Model(),far=new Model()
 function frame(u=0,v=0,d=pi,level=grade(u,v)){
   const [x,z]=world(u,v)
   for(const b of [m,far])b.frame(x,level,z,A+d)
 }
 const box=(...v)=>m.box(...v)
 function mass(x,y,z,w,h,d,col){
   box(x,y,z,w,h,d,col)
   far.box(x,y,z,w,h,d,col===brick?'#905141':col===cement?'#c7b9a3':col===glass?'#394e54':col)
 }
 const type=(text,x,y,z,w,h,col=white,space=32)=>raised(m,text,x,y,z,w,h,col,space)
 const pane=(l,b,r,t,z,c)=>m.quad([l,b,z],[r,b,z],[r,t,z],[l,t,z],c)
 // Extrude the actual footprint. Cross-sections between unequal roof planes
 // have a single exposed party wall and no parapet over the lower wing.
 const seams=new Set([-129.9,-81.3,-19.3,5.1,53,85,52])
 for(const [name,{p,roof}]of Object.entries(wings)){
    const y=roof-95,light=name==='east'||name==='screen'||name==='bank'
    const stone=name==='east'||name==='atrium',paint=stone?sand:name==='west'?cream:name==='market'?cream:cement
    const roofColor=light?'#cecac3':'#595754',wall=stone?tile:brick
    frame(0,0,0,0)
    for(const [i,j,k]of T.ShapeUtils.triangulateShape(p.map(([u,v])=>new T.Vector2(u,v)),[])){
       const pts=[k,j,i].map(h=>[p[h][0],y,p[h][1]])
       m.tri(...pts,roofColor);far.tri(...pts,roofColor)
    }
    for(let i=0;i<p.length;i++){
       const [x,z]=p[i],[u,v]=p[(i+1)%p.length]
       const w=Math.hypot(x-u,z-v),d=Math.atan2(z-v,x-u)
       if(w<.008)continue
       const seam=x===u&&seams.has(x)
       const mid=(x+u)/2,depth=(z+v)/2
       frame(mid,depth,d,0)
       let base=grade(mid,depth),line=Math.min(y-1.44,base+(name==='west'?3.68:4.16))
       const lower=name==='theater'||name==='screen'?'#ae805e':wall
       if(seam){
          const other=Object.values(wings).find(b=>b.p!==p&&b.p.some(([a,c],k)=>a===x&&b.p[(k+1)%b.p.length][0]===x&&Math.min(c,b.p[(k+1)%b.p.length][1])<=depth&&Math.max(c,b.p[(k+1)%b.p.length][1])>=depth))
          if(other){
             const bottom=other.roof-95
             if(bottom<y)for(const b of [m,far])b.quad([-w/2,bottom,0],[w/2,bottom,0],[w/2,y,0],[-w/2,y,0],mortar)
             continue
          }
       }
       pane(-w/2,-50,w/2,line,0,lower)
       pane(-w/2,line,w/2,y+.18,0,paint)
       far.quad([-w/2,-50,0],[w/2,-50,0],[w/2,line,0],[-w/2,line,0],'#965949')
       far.quad([-w/2,line,0],[w/2,line,0],[w/2,y+.24,0],[-w/2,y+.24,0],cream)
       box(0,y+.17,0,w+.06,.19,.32,charcoal)
       box(0,y-.045,.046,w,.2,.15,mortar)
       box(0,line,.065,w,.18,.18,cream)
       box(0,line-.145,.035,w,.091,.13,'#654336')
       if(w>4.5){
          const bays=Math.ceil(w/(depth<30?4.4:7.6))
          for(let j=1;j<bays;j++){
            const x=(j/bays-.5)*w
            box(x,(line+y)/2,.018,.033,y-line,.04,'#958474')
            if(depth>26&&j%3===1){
              box(x,(y+base)/2,.09,.15,y-base+1,.18,steel)
              box(x,y-.265,.15,.32,.44,.28,charcoal)
              box(x,base+1.5,.11,.2,.075,.21,dark)
            }
          }
       }
    }
 }
 // A group of aluminum storefronts under a common head, with sills,
 // kick plates, transoms, handles and individual vestibule doors.
 function glazing(x,z,w,h=3.47,n=8,doors=true){
    box(x,h*.5,z,w+.14,h+.27,.27,dark)
    const t=w/n
    for(let j=0;j<n;j++){
      const center=x-w/2+(j+.5)*t
      const door=doors&&Math.abs(j+.5-n/2)<1.1
      const at=m.pos.length
      pane(center-t*.5+.04,door?.14:.4,center+t*.5-.04,h-.15,z+.146,glass)
      for(let k=at;k<m.pos.length;k+=3){
        m.col[k]=-4;m.col[k+1]=j+.5;m.col[k+2]=m.pos[k+1]-m.y
      }
      box(center-t*.5,h/2,z+.156,.069,h,.092,alum)
      if(!door)box(center,.187,z+.165,t,.4,.12,steel)
      else{
        box(center,.198,z+.168,t-.08,.14,.056,alum)
        box(center+.25*(x>center?1:-1),1.08,z+.234,.039,.48,.063,white)
        box(center,1.52,z+.175,t-.087,.052,.03,white)
      }
    }
    box(x+w/2,h/2,z+.156,.08,h,.091,alum)
    box(x,2.44,z+.164,w,.09,.12,alum)
    box(x,h-.07,z+.154,w,.14,.137,alum)
    if(h>4)box(x,3.91,z+.16,w,.093,.125,alum)
 }
 function awning(x,z,w,y,col,drop=.53){
    const edge=y-drop,front=z+1.5
    m.quad([x-w/2,y,z],[x-w/2,edge,front],[x+w/2,edge,front],[x+w/2,y,z],col)
    for(let i of [-1,1]){
       const u=x+i*w/2
       m.tri([u,y,z],[u,edge,z],[u,edge,front],col)
       m.rod([u,edge-.22,front],[u,y+.39,z],.028,.028,dark)
    }
    box(x,edge-.11,front,w,.24,.095,col)
    box(x,edge-.218,front+.033,w,.03,.064,cream)
 }
 function arch(w,h,y,z,thick,depth,c,fill){
    const curve=t=>y+h*(1-(t*2/w)**2)
    for(let i=0;i<32;i++){
      const l=(i/32-.5)*w,r=l+w/32,b=curve(l),t=curve(r)
      m.quad([l,b,z],[r,t,z],[r,t+thick,z],[l,b+thick,z],c)
      m.quad([l,b+thick,z],[r,t+thick,z],[r,t+thick,z-depth],[l,b+thick,z-depth],cream)
      m.quad([l,b,z-depth],[r,t,z-depth],[r,t,z],[l,b,z],'#765749')
      if(fill)m.quad([l,y-.2,z-.17],[r,y-.2,z-.17],[r,t+.1,z-.17],[l,b+.1,z-.17],fill)
    }
 }
 // Western department store. Ribbed precast wings, a shallow faceted canopy
 // and the raised name left of the recessed portal, viewed from the drive.
 frame(-157.8,15.52)
 for(let sign of [-1,1]){
    for(let i=0;i<5;i++){
       const x=sign*(8.65+i*4.08)
       box(x,3,-2.34,.76,7.03,.8,mortar)
       for(let j=-1;j<=1;j++)box(x+j*.19,3,-1.9,.092,7.02,.14,cream)
    }
    box(sign*7.64,3.2,-.2,1,7.2,1.49,cement)
    box(6.63*sign,1.56,.28,.55,3.89,.61,mortar)
 }
 mass(0,5.14,-.23,14.67,3.72,1.2,cream)
 glazing(0,.41,12.67,3.69,12)
 box(0,3.56,1.07,14.9,.22,2.56,'#775c48')
 for(let i=0;i<14;i++){
   const x=(i-6.5)*1.063
   m.quad([x-.53,4.27,.4],[x-.53,3.63,2.42],[x+.53,3.63,2.42],[x+.53,4.27,.4],cream)
 }
 box(0,3.51,2.44,14.9,.34,.15,sand)
 box(-14.37,5.36,-1.49,11.8,2.66,.36,'#a78d75')
 type('JCPenney',-14.37,4.91,-1.29,10.63,1.14,white,-8)
 // Two mall vestibules with a vaulted fanlight, tapered masonry piers,
 // a steel lattice and a painted canopy. Their setbacks differ by 4.6 m.
 function foyer(x,z){
    frame(x,z)
    mass(0,4.04,-.03,12,7.4,.71,brick)
    glazing(0,.46,9.5,5.9,10)
    arch(10.74,1.98,5.84,1.19,.53,1.44,'#b05839',glass)
    for(let i=-4;i<=4;i++){
      const y=5.84+1.98*(1-(i*1.12/5.37)**2)
      m.rod([0,5.82,1.104],[i*1.12,y,1.104],.036,.036,cream)
    }
    for(let s of [-1,1]){
       mass(s*5.63,3.52,.33,1.53,8.04,1.32,brick)
       box(s*5.63,7.63,.36,1.71,.35,1.49,cream)
       box(s*5.63,3.44,.83,1.59,.24,1.25,sand)
       box(s*4.08,1.74,2.67,.179,3.52,.21,steel)
    }
    box(0,3.52,1.7,11.6,.26,3.28,steel)
    box(0,3.87,3.34,11.8,.99,.16,'#185262')
    type('HAMPSHIRE MALL',0,3.6,3.44,9.89,.566)
 }
 foyer(-87.29,24.02);foyer(62.81,19.44)
 // Sporting goods. Staggered masonry returns and light banding around
 // the green sign panel. The two flanking stretches are unequal.
 frame(-46.4,-6.79)
 mass(0,6.11,-.72,14.55,6.23,1.99,green)
 glazing(0,.24,10.52,4.05,10)
 box(0,4.14,.66,11.68,.24,1.44,cream)
 box(0,9.29,-.58,15.18,.22,2.63,cream)
 box(0,9.5,-.58,15.36,.27,2.78,dark)
 type("DICK'S",0,6.3,.34,8.82,2.12,white,-3)
 type('SPORTING GOODS',0,5.07,.34,9.98,.83)
 for(const s of [-1,1]){
   const x=s*6.51
   mass(x,4.55,-.17,1.95,10.47,1.88,brick)
   for(let j=1;j<=7;j++)box(x,j*1.26,-.152,2.02,.139,1.959,cream)
   box(x,9.8,-.19,2.27,.35,2.2,cream);box(x,10.09,-.19,2.37,.21,2.29,dark)
   for(let k=0;k<(s===-1?3:4);k++){
     const u=s*(10.87+k*6.31)
     glazing(u,-3.84,4.91,3.66,4,false)
     awning(u,-3.75,5.67,4.17,green)
     box(u+s*2.996,2.1,-4.01,.61,5.29,1.02,brick)
   }
 }
 // Eastern pet shop. Raised panel, blue fabric shades and brick returns.
 frame(29.2,-1.05)
 mass(0,6.04,-.46,21.56,4.65,1.59,cream)
 box(0,8.35,-.47,22.15,.26,1.81,blue)
 box(0,8.06,-.37,21.87,.14,1.65,white)
 type('PET',-4.13,5.36,.358,5.4,1.81,red,9)
 type('SMART',2.65,5.36,.358,8.41,1.81,blue,9)
 glazing(0,.35,8.89,4.1,8)
 for(let s of [-1,1]){
    mass(s*9.79,3.98,-.21,1.94,9.21,1.3,brick)
    box(s*9.79,8.59,-.22,2.13,.27,1.51,cream)
    for(let x of [6.65,14.02,20.25]){
       glazing(s*x,.28,x===6.65?3.65:4.75,3.41,4,false)
       awning(x*s,.33,x===6.65?3.93:5.35,3.96,blue)
    }
 }
 box(0,4.4,1.11,10.11,.23,2.28,blue)
 // Eastern anchor. Arch with a deep soffit and projecting entry pavilion.
 frame(98.4,11.62)
 mass(0,5.43,-.68,21.25,5.46,1.96,sand)
 glazing(0,.41,17.2,4.5,16)
 for(let s of [-1,1]){
   mass(s*9.67,3.89,.2,2.54,8.85,1.92,tile)
   box(s*9.67,8.31,.23,2.84,.34,2.11,cream)
   box(s*9.67,4.51,.21,2.71,.22,2.02,cream)
   box(s*5.48,1.64,.72,.77,4.84,1.04,tile)
 }
 arch(21.21,2.86,7.84,1.43,.58,3.55,cream,sand)
 box(0,4.55,1.45,17.36,.38,2.77,'#87614b')
 box(0,4.76,2.73,17.58,.15,.33,cream)
 type('TARGET',0,6.21,1.3,12.93,1.91,red,23)
 for(let i=0;i<8;i++){
   const u=111.9+i*4.43
   frame(u,13.24-(u-111.9)*.016)
   box(0,3.07,.046,.61,7.72,.54,sand)
   box(0,6.89,.03,.79,.22,.77,cream)
 }
 // Service entrances and loading docks on the west and southern returns.
 for(const [u,v,a,n]of [[-164,106.75,0,2],[-94,105.83,0,3],[161,118.54,0,3],[201.62,81,-pi/2,2],[-185.7,88,pi/2,2]]){
    frame(u,v,a)
    for(let j=0;j<n;j++){
       const x=(j-(n-1)/2)*4.6
       box(x,2.12,.17,3.6,4.76,.36,dark)
       pane(x-1.54,.88,x+1.54,4.12,.368,alum)
       for(let i=0;i<8;i++)box(x,1.05+i*.38,.392,3.08,.033,.041,steel)
       for(let k of [-1,1])m.rod([x+k*1.64,-.2,.78],[x+k*1.64,1.23,.78],.09,.09,'#daa330',9)
    }
 }
 frame(1.6,204.03,0)
 for(let x of [-42,-20,4,24,44]){
    box(x,1.22,.12,2.56,2.78,1.31,dark)
    box(x,1.18,.79,2.31,2.55,.06,steel)
    box(x,1.23,.83,.06,2.57,.07,charcoal)
    box(x,2.77,.84,.79,.18,.17,cream)
 }
 // Rooftop plant and the photovoltaic fields visible in the spring orthophoto.
 frame(0,0,0,0)
 function hvac(u,v,key,w=2.2){
   const h=wings[key].roof-95
   box(u,h+.19,v,w+.22,.4,2.78,charcoal)
   box(u,h+.7,v,w,1,2.51,alum)
   for(let z of [-1,1])for(let i=0;i<4;i++)
     box(u,h+.5+.13*i,v+z*1.26,w*.82,.06,.04,dark)
   box(u,h+1.24,v,w+.11,.12,2.58,cream)
   m.rod([u,h+1.29,v],[u,h+1.38,v],.62,.62,dark,10)
 }
 for(let j=0;j<8;j++)hvac(-41+j*12.53,183,'theater',3.74)
 for(const [u,v,key]of [[-143,43,'west'],[-176,87,'west'],[-101,90,'foyer'],[-71,24,'sport'],[-49,16,'sport'],[-26,59,'sport'],[-5,58,'center'],[-5,101,'center'],[12,51,'pets'],[29,14,'pets'],[39,102,'pets'],[68,38,'atrium'],[69,67,'atrium'],[96,39,'east'],[113,42,'east'],[170,43,'east'],[194,63,'east'],[170,100,'east']])hvac(u,v,key)
 const top=wings.east.roof-95
 for(const [u,v,n,k]of [[103,21,5,5],[143,32,6,6],[87,54,9,7],[116,54,8,8],[143,52,7,11],[167,55,7,11],[100,81,8,5],[152,79,7,5]]){
    for(let j=0;j<k;j++)for(let i=0;i<n;i++){
       let x=u+i*2.45,z=v+j*2.78
       m.quad([x,top+.52,z],[x,top+.17,z+2.42],[x+2.39,top+.17,z+2.42],[x+2.39,top+.52,z],'#394756')
    }
 }
 // Outparcels. The market door is at the south-east corner of a long,
 // narrow building. Signs are original raised type, never photo decals.
 frame(-5.64,-104.98,-pi/2)
 glazing(0,.28,5.59,3.24,6)
 awning(0,.4,6.16,3.59,red)
 frame(-10.36,-122.38,-pi/2)
 for(let x of [-12,-5.5,1,7.5]){
    glazing(x,.24,5.63,3.17,4,false)
    awning(x,.4,6.05,3.66,'#a32320')
 }
 box(1.8,5.03,.25,15.9,2.03,.47,cream)
 type("TRADER JOE'S",1.8,4.57,.51,13.66,.97,'#ac2220')
 frame(-21.68,-101.26,0)
 box(0,5.2,.18,19.89,2.53,.51,cream)
 type("TRADER JOE'S",0,4.65,.45,16.71,1.21,'#a11e1d')
 for(let x of [-9,-3,3,9]){glazing(x,.34,4.72,3.13,4,false);awning(x,.46,5.31,3.8,red)}
 for(const [u,v,angle,n,col]of [[49.7,-174.36,pi,2,'#884633'],[49.65,-149.92,0,2,'#884633'],[42.2,-162,pi/2,3,'#884633'],[107,-165.14,pi,4,green],[107,-148.59,0,4,green],[123.1,-157,-pi/2,2,green],[-106.8,-137.17,pi,3,blue],[-106.8,-121.25,0,3,blue],[-97.85,-129,-pi/2,2,blue]]){
    frame(u,v,angle)
    for(let i=0;i<n;i++){
       const x=(i-(n-1)/2)*5.21
       glazing(x,.15,4.62,3.45,4,i===1);awning(x,.2,4.97,3.84,col)
    }
 }
 // Directory near the through road. Visible from both directions.
 frame(177.1,-164.6,-pi/2)
 for(const s of [-1,1])mass(s*3.43,5,0,.46,10.9,.6,charcoal)
 mass(0,6.11,0,6.74,8.6,.52,dark)
 for(const a of [pi/2,-pi/2]){
   frame(177.1,-164.6,a)
   for(const [i,[label,c,t]]of [['HAMPSHIRE MALL',green,white],['TARGET',white,red],["DICK'S",green,white],['PETSMART',cream,blue],['CINEMARK',red,white],['JCPenney',white,dark]].entries()){
      box(0,9.63-i*1.41,.347,6.24,1.29,.148,c)
      type(label,0,9.38-i*1.41,.433,5.64,i===0?.5:.67,t,30)
   }
 }
 return {m,far}
}
