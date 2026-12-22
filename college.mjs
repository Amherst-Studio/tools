import {bromery} from './bromery.mjs'
import {crossing} from './college-crossing.mjs'
import {gardens} from './college-gardens.mjs'
// Original exterior models in measured Amherst coordinates. Axes, heights,
// roof breaks and water level come from college-survey.py. Ornament is an
// interpretation of public exterior views, not an architectural drawing.
import {writeFileSync as write} from 'node:fs'
import {Model} from '../src/models.js'
import {random} from '../src/geo.js'
import paths from '../src/college-paths.json' with {type:'json'}
import survey from '../src/college-survey.json' with {type:'json'}
import {lib,chap,a,tower,belfry,court,local,world,base,deck,grade,data} from './college-site.mjs'
import {stoneMaps} from './college-materials.mjs'
const pi=Math.PI,r=random(1853)
const granite='#ff0001',slate='#00feff',brick='#ff00ff',glass='#ffff00',brownstone='#9e6246'
const wood='#56382a',flashing='#514649',sand='#c7b090',iron='#333537',trim='#c4bfb1'
const details=new Model(),library=new Model(),chapel=new Model()
const frame=(m,site,u,v,y,rot=0)=>{
 const [x,z]=world(site,u,v);return m.frame(x,y,z,a+rot)
}
function facade(m,x,b,z,w,h,color){
 m.quad([x-w/2,b,z],[x+w/2,b,z],[x+w/2,b+h,z],[x-w/2,b+h,z],color)
}
function pane(m,x,b,z,w,h,seed){
 facade(m,x,b,z,w,h,glass)
 const k=m.col.length-18
 for(let i=0;i<6;i++){
   const f=k+3*i
   m.col[f]=-4;m.col[f+1]=seed;m.col[f+2]=m.pos[f+1]-m.y-b
 }
}
function band(m,x,b,z,w,h,d,color){m.box(x,b+h/2,z,w,h,d,color)}
function segment(m,x,y,X,Y,z,w,d,color){
 const len=Math.hypot(X-x,Y-y),dx=(Y-y)*.5*w/len,dy=(x-X)*.5*w/len
 const p=[[x+dx,y+dy,z],[X+dx,Y+dy,z],[X-dx,Y-dy,z],[x-dx,y-dy,z]]
 m.quad(...p,color)
 const q=p.map(([u,v])=>[u,v,z-d])
 for(let i=0;i<4;i++){const j=(i+1)%4;m.quad(q[i],q[j],p[j],p[i],color)}
 m.quad(...q.reverse(),color)
}
// Extruded radial stone voussoirs. The shadow reveal and jambs occupy
// different depths so the recess remains readable at glancing angles.
function arch(m,x,y,z,inner,outer,depth,n,whole=false,color=brownstone){
 const step=pi*(whole?2:1)/n
 const p=(t,w,h)=>[x+w*Math.cos(t),y+w*Math.sin(t),z+h]
 for(let j=0;j<n;j++){
   const t=j*step,b=t+step,hi=depth*(j===n>>1?1.12:1)
   const swatch=color===brownstone?[brownstone,'#ab7354','#985e44','#925b43'][j%4]:color
   const P=p(t,inner,hi),Q=p(t,outer,hi),R=p(b,outer,hi),S=p(b,inner,hi)
   m.quad(P,Q,R,S,swatch)
   m.quad(P,S,p(b,inner,0),p(t,inner,0),wood)
   m.quad(Q,p(t,outer,0),p(b,outer,0),R,swatch)
 }
}
function disk(m,x,y,z,radius,color,whole=true,n=36){
 for(let j=0;j<n;j++){
   const t=j*pi*(whole?2:1)/n,b=(j+1)*pi*(whole?2:1)/n
   m.tri([x,y,z],[x+radius*Math.cos(t),y+radius*Math.sin(t),z],[x+radius*Math.cos(b),y+radius*Math.sin(b),z],color)
 }
}
function window(m,f,x,y,z,w,h,kind='glass'){
 const radius=w*.5,top=y+h-radius,frameWidth=Math.min(.35,w*.29)
 const bell=kind==='bell',door=kind==='door'
 arch(m,x,top,z+.026,radius,radius+frameWidth,.163,15)
 disk(m,x,top,z+.04,radius,door?wood:'#28262a',false,15)
 facade(m,x,y,z+.034,w,top-y,door?wood:'#2e2725')
 if(bell){
   for(let i=0;i<15;i++)m.box(x,y+.16+i*.222,z+.068,w-.09,.158,.066,'#412e2a')
 }else if(door){
   for(let j=-5;j<=5;j++)f.box(x+j*w*.086,y+(top-y)*.5,z+.06,.016,top-y,.028,'#352220')
   f.box(x,y+(top-y)*.5,z+.076,.056,top-y,.038,'#342723')
   for(const s of [-1,1])f.box(x+s*.127,y+1.21,z+.154,.036,.46,.06,'#c79b53')
 }else{
   pane(f,x,y+.09,z+.057,w-.14,top-y-.14,Math.floor(r()*173))
   f.box(x,(y+top)/2,z+.079,.045,top-y,.077,'#403131')
   for(let v=top;v>y+.39;v-=.89)f.box(x,v,z+.088,w,.058,.065,wood)
   for(const j of [1,2,3])segment(f,x,top,x+radius*Math.cos(j*pi/4),top+radius*Math.sin(j*pi/4),z+.094,.038,.058,wood)
 }
 for(const s of [-1,1]){
   m.box(x+s*(radius+.048),(y+top)*.5,z+.052,.115,top-y,.154,bell?brownstone:wood)
   f.box(x+s*(radius+.049),top-.081,z+.093,.262,.138,.27,brownstone)
 }
 m.box(x,y-.094,z+.11,w+.47,.19,.31,brownstone)
}
function gable(m,w,eave,high,depth,peak=0){
 const l=-w/2,r=w/2,h=depth/2,top=high+.12
 for(const s of [-1,1]){
   m.tri([l*s,eave,s*h],[r*s,eave,s*h],[peak,high,s*h],granite)
   m.quad([peak,top,-s*(h+.31)],[peak,top,s*(h+.31)],[s*(r+.46),eave-.28,s*(h+.31)],[s*(r+.46),eave-.28,-s*(h+.31)],slate)
   m.box(s*(r+.43),eave-.3,0,.17,.2,depth+.68,flashing)
 }
 m.box(peak,high+.162,0,.19,.144,depth+.62,flashing)
}
function rake(m,f,w,eave,high,z,peak=0){
 for(const s of [-1,1]){
   segment(m,peak,high+.1,s*(w/2+.47),eave-.3,z+.345,.24,.47,brownstone)
   segment(f,peak,high-.3,s*w/2,eave-.47,z+.16,.14,.23,trim)
   for(let j=1;j<15;j++){
     const t=j/15
     f.box(peak*(1-t)+t*s*w/2,high-.64-(high-eave)*t,z+.105,.19,.19,.28,trim)
   }
 }
 f.rod([peak,high+.03,z+.15],[peak,high+.76,z+.15],.136,.045,flashing)
 f.ball(peak,high+.66,z+.15,.15,.16,.15,sand)
}
function clock(m,f){
 const y=23.1,z=2.84
 arch(m,0,y,z,1.037,1.42,.13,32,true)
 disk(m,0,y,z+.139,1.068,'#261f1a')
 disk(m,0,y,z+.151,.99,'#f3e9cf')
 for(let j=0;j<60;j++){
   const t=j*pi/30,h=j%5?.92:.705
   segment(f,Math.cos(t)*h,y+Math.sin(t)*h,Math.cos(t)*.966,y+Math.sin(t)*.966,z+.174,j%5?.019:.091,.023,iron)
 }
 for(const [t,h,w] of [[1.04,.89,.071],[2.58,.65,.092]])segment(m,-.14*Math.cos(t),y-.14*Math.sin(t),h*Math.cos(t),y+h*Math.sin(t),z+.203,w,.035,iron)
 disk(m,0,y,z+.207,.097,wood,true,12)
}
function oldChapel(m,f){
 const origin=(x,z,rotation=0)=>{
   for(const model of [m,f])frame(model,chap,x,z,base,rotation)
 }
 const ridge=survey.ridge.median-base+.39
 // Two intersecting gables. The long ridge sits slightly west of the
 // center of the plan. Only the south side has the modern glass porch.
 for(const [u,v,w,d,rot] of [[-1.77,-1.04,16.95,22.85,0],[-.6,-1.49,13.2,20.34,pi/2]]){
   origin(u,v,rot)
   band(m,0,-2,0,w,9.73,d,granite)
   const peak=rot===0?1.18:-1.09
   gable(m,w,7.73,ridge,d,peak)
   for(let side=0;side<2;side++){
     origin(u,v,rot+side*pi)
     const z=d/2,end=rot===0
     rake(m,f,w,7.73,ridge,z,side?-peak:peak)
     for(const [y,h] of [[.49,.22],[4.31,.28],[7.44,.21],[11.15,.17]]){
       const width=y<10?w+.07:w*.54
       m.box(0,y,z+.066,width,h,.182,brownstone)
     }
     if(end&&!side){
       for(const x of [-3.45,-1.15,1.15,3.45])window(m,f,x,5.33,z,1.39,2.82)
       disk(m,0,10.62,z+.04,1.163,'#34313a')
       arch(m,0,10.62,z+.036,1.13,1.5,.16,30,true)
       for(const t of [-1,1])f.box(t*.35,10.62,z+.09,.061,2.1,.08,wood)
       f.box(0,10.62,z+.09,2.24,.05,.08,wood)
       for(const s of [-1,1]){
         for(const k of [5.51,7.11]){
           window(m,f,s*k,5.46,z,1.02,2.34)
           window(m,f,s*k,1.85,z,1.02,1.46)
         }
         disk(m,s*6.35,8.4,z+.051,.495,'#373236')
         arch(f,s*6.35,8.4,z+.05,.473,.75,.11,20,true)
       }
     }else{
       for(const t of [-1,0,1])window(m,f,t*2.65,5.54,z,1.55,t===0?6.84:4.83)
       for(let j=-2;j<=2;j++)window(m,f,j*1.99,1.44,z,1.27,2.76,'lower')
       f.box(0,13.48,z+.05,.52,.95,.18,brownstone)
       f.box(0,13.48,z+.158,.23,.59,.06,iron)
     }
     if(!end)continue
     for(const s of [-1,1]){
       m.box(s*(w*.5+.06),.53,0,.195,.24,d+.06,brownstone)
       for(let j=-10;j<=10;j++)f.box(s*(w*.5+.143),7.25,j,.35,.21,.19,trim)
     }
   }
 }
 for(const t of [-1,1]){
   origin(-1.77,-1.04,t*pi/2)
   for(const x of [-9.34,9.34])for(const y of [1.36,5.29])window(m,f,x,y,8.475,1.11,2.39)
 }
 // Small side portal with a steep slate hood.
 origin(-10.6,6.53,pi/2)
 band(m,0,-1,0,3.63,4.15,2.6,granite);gable(m,3.63,3.15,5.61,2.6)
 rake(m,f,3.63,3.15,5.61,1.3)
 window(m,f,0,.19,1.3,1.91,3.48,'door')
 const [u,v]=belfry
 origin(u,v)
 band(m,0,-1.9,0,5.33,23.51,5.33,granite)
 band(m,0,21.54,0,5.61,.32,5.61,brownstone)
 for(const [y,w,h] of [[.56,5.56,.21],[4.36,5.54,.25],[9,5.53,.24],[13.24,5.73,.29],[14.26,5.74,.27],[20.11,5.58,.27],[21.11,5.68,.3]]){
    m.box(0,y,0,w,h,w,brownstone)
    f.box(0,y+h*.75,0,w+.055,.096,w+.055,sand)
 }
 for(let j=0;j<4;j++){
   origin(u,v,j*pi/2)
   window(m,f,0,9.67,2.665,.86,2.86)
   window(m,f,0,14.94,2.665,2.78,4.72,'bell')
   if(j===3){
     window(m,f,0,.37,2.665,2.18,3.67,'door')
     arch(m,0,2.95,2.69,1.43,1.86,.21,17)
     for(let k=0;k<3;k++)m.box(0,.06+k*.117,3.265-.155*k,3.51,.116,1.23-.31*k,trim)
     for(const s of [-1,1])segment(m,0,5.21,2.36*s,3.4,3.13,.27,.51,brownstone)
   }else window(m,f,0,1.66,2.665,.94,1.95)
   for(let k=-5;k<=5;k++)f.box(k*.41,13.74,2.68,.22,.45,.24,brownstone)
   for(const s of [-1,1])m.box(s*2.44,10.95,2.681,.41,20.53,.155,granite)
   // Clock dormer cuts into the tower spire.
   m.tri([-2.76,21.67,2.805],[2.76,21.67,2.805],[0,25.64,2.805],granite)
   for(const s of [-1,1]){
     segment(m,0,25.64,s*2.78,21.65,2.884,.24,.41,brownstone)
     m.tri([0,25.64,2.805],[2.78*s,21.65,2.805],[0,25.64,1.62],slate)
   }
   clock(m,f)
   // The slate skirt flares around the clocks. Fit the narrower upper
   // roof separately from its metal finial and the four dormers.
   const tip=survey.finial-base-2.38
   const skirt=[2.87,21.74,2.87],hip=[1.24,25.76,1.24]
   m.quad([-2.87,21.74,2.87],skirt,hip,[-1.24,25.76,1.24],slate)
   m.tri([-1.24,25.76,1.24],hip,[0,tip,0],slate)
   m.rod(skirt,hip,.069,.06,flashing)
   m.rod(hip,[0,tip,0],.06,.029,flashing)
 }
 const top=survey.finial-base
 m.rod([0,top-2.57,0],[0,top,0],.066,.034,'#ad8641')
 m.ball(0,top-.69,0,.16,.18,.16,'#eabd59',true)
 m.box(0,top-.32,0,.98,.066,.051,'#a98b5a')
 // Accessible glass pavilion and curved approach beyond the old wall.
 origin(.06,11.46)
 m.box(0,4.1,0,9.82,.22,4.27,'#465756')
 for(let side=0;side<3;side++){
   origin(.06,11.46,[0,pi/2,-pi/2][side])
   const n=side?3:7,length=side?4.08:9.42,z=side?4.71:2.04,w=length/n
   for(let j=0;j<n;j++){
     const x=(j+.5)*w-length*.5
     pane(m,x,.446,z,w,3.61,j+side*7)
     f.box(x-w*.5,2.26,z+.052,.085,3.62,.135,'#58645d')
     f.box(x,3.12,z+.022,w,.079,.099,'#68716a')
   }
   f.box(length*.5,2.26,z+.05,.085,3.62,.135,'#58645d')
 }
 origin(.06,11.46)
 band(m,0,-.65,0,9.74,1.12,4.51,trim)
 for(let i=0;i<4;i++)m.box(0,i*.109+.045,3.12-.18*i,10.16,.113,1.76-i*.36,trim)
 for(const s of [-1,1]){
   for(const t of [0,1,2,3,4])f.box(s*(4.53+t*1.09),.87-.1*t,3.32,.046,1,.046,'#727576')
   for(const h of [1.3,.92])f.rod([s*4.53,h,3.32],[s*8.89,h-.4,3.32],.032,.032,'#676966')
 }
}
function duBois(m,f){
 const [u,v]=tower
 function origin(rot=0){
   for(const mesh of [m,f])frame(mesh,lib,u,v,deck,rot)
 }
 origin()
 const roof=survey.roof.p90-deck,floor=3.98,lintel=roof-3.79
 // The top row of brickwork screens a recessed north service roof.
 // Fit the two raised enclosures independently of the south roof plane.
 const lower=survey.serviceRoof.median-deck,upper=survey.mainRoof.median-deck
 band(m,0,-1,0,30.54,lower+.92,30.54,brick)
 m.box(0,lower-.064,-9.94,30.53,.128,10.64,'#83827c')
 band(m,0,lower-.14,5.31,30.54,upper-lower+.14,19.93,'#91887d')
 for(const [x,w] of [[-7.73,7.33],[6.28,7.04]]){
   const target=70.06-deck
   band(m,x,lower-.15,-7.27,w,target-lower+.15,4.14,'#92938c')
   for(let i=-1;i<=1;i++)m.box(x+i*w*.29,target+.098,-7.33,w*.27,.2,4.06,'#636869')
   m.box(x,target+.14,-5.04,w+.11,.31,.22,trim)
 }
 for(const side of [-1,1]){
   m.box(side*11.8,lower+.48,-7.89,3.38,.98,2.11,'#8e908f')
   m.box(side*4.7,lower+.76,-10.23,9.25,1.52,1.16,'#898987')
 }
 for(const s of [-1,1])m.rod([s*12.3,roof+2,-4.6],[s*12.3,roof+8,-4.6],.115,.05,'#7d7e7b')
 // Deep masonry fins. Seven recessed vertical lights per face. Leave the
 // corners stepped back and break the mullion line at each floor.
 for(let side=0;side<4;side++){
   origin(side*pi/2)
   band(m,0,lintel,16.23,30.46,roof-lintel,1.92,brick)
   band(m,0,3.54,16.14,30.45,.58,2.07,'#9b7662')
   for(let i=0;i<=7;i++){
     const x=(i-3.5)*4.02
     band(m,x,-.32,16.22,2.282,lintel+.33,1.94,brick)
     f.box(x,1.04,17.22,2.29,2.1,.072,'#8c5945')
   }
   for(let i=-3;i<=3;i++){
     const x=i*4.02
     facade(m,x,.08,15.34,1.87,lintel-.08,'#272527')
     pane(f,x,.1,15.398,1.803,3.43,side*7+i+10)
     for(let j=0;j<25;j++){
       const y=floor+j*(lintel-floor)/25
       // Deep grey metal spandrels, narrow lintels and a brick break
       // at the upper mechanical level, behind the masonry piers.
       facade(m,x,y,15.371,1.801,1.08,j===22?'#b3987b':'#483d3b')
       const col=r()<.18?'#465259':r()<.21?'#343837':'#35363c'
       if(j>=23)pane(m,x,y+1.08,15.387,1.83,2.18,72+j+i)
       else facade(m,x,y+1.08,15.387,1.83,2.18,col)
       f.box(x,y+1.063,15.42,1.83,.063,.09,'#201e1f')
     }
     f.box(x,lintel*.5,15.42,.057,lintel,.068,'#312929')
   }
 }
 origin()
 // Low modern canopy on the south entry.
 m.box(0,4.15,19.4,14.7,.34,9.41,trim)
 m.box(0,3.81,19.4,14.16,.36,9.19,'#5c574f')
 for(let i=-4;i<=4;i++){
   pane(m,i*1.492,.02,23.07,1.496,3.57,41+i)
   f.box(i*1.492-.74,1.8,23.118,.079,3.66,.131,'#737066')
   f.box(i*1.492,2.67,23.113,1.49,.098,.126,'#958979')
 }
 for(const s of [-1,1]){
   m.box(6.86*s,1.7,20.15,.44,3.86,6.14,brick)
   f.box(.63*s,1.28,23.22,.063,.76,.083,'#cbb68c')
 }
 // Walkable plaza on all four sides of the open court. Match WalkLift.
 frame(m,lib,0,0,deck)
 // The east edge of the plaza stands above the path on the pond side.
 // Retain that height change behind a capped masonry wall and rail.
 frame(f,lib,32.54,-.25,deck,-pi/2)
 m.box(32.55,-2,-.25,.52,4.44,90,brick)
 f.box(0,.27,0,90.18,.16,.78,trim)
 for(const h of [.495,.84,1.19])f.box(0,h,0,90.11,.063,.083,iron)
 for(let i=-60;i<=60;i++)f.box(i*.75,.755,0,.052,.88,.052,iron)
 const [l,t,h,b]=court
 for(const [x0,z0,x1,z1] of [[-32.6,-49.3,32.6,t],[-32.6,b,32.6,49.3],[-32.6,t,l,b],[h,t,32.6,b]]){
   m.box((x0+x1)/2,-1.66,(z0+z1)/2,x1-x0,3.24,z1-z0,'#b0a298')
 }
 for(const mesh of [m,f])frame(mesh,lib,(l+h)/2,(b+t)/2,deck)
 m.box(0,-4.183,0,h-l,.49,b-t,'#b2a49b')
 for(let side=0;side<4;side++){
   for(const mesh of [m,f])frame(mesh,lib,(l+h)/2,(b+t)/2,deck,side*pi/2)
   const w=side%2?b-t:h-l,z=(side%2?h-l:b-t)/2
   m.box(0,-1.82,z+.04,w,5.23,.52,brick)
   m.box(0,.79,z+.05,w+.47,.163,.69,trim)
   m.box(0,.94,z+.04,w+.44,.16,.44,'#605d55')
   for(let j=0;j<16;j++){
     const x=(j-7.5)*w/16
     f.box(x,-2.08,z-.31,w/16-.115,3.29,.18,'#344346')
     f.box(x,-.36,z-.34,w/16,.17,.36,trim)
     f.box(x,-2.12,z-.43,.085,3.25,.14,'#796e61')
   }
 }
 for(const [x,z] of [[-10,-10],[10,10],[10,-10],[-10,10]]){
   m.box(x,-3.76,z,6.3,.44,6.3,'#a89780')
   m.box(x,-3.51,z,5.81,.08,5.81,'#4c412c')

 }
}
// Split the path union on the game's exact terrain grid and each cell
// diagonal. Never interpolate across a change of slope at a path edge.
function clip(p,distance){
 const out=[]
 for(let i=0,j=p.length-1;i<p.length;j=i++){
   const a=p[j],b=p[i],x=distance(...a),y=distance(...b)
   if((x<0)!==(y<0))out.push(a.map((v,k)=>v+(b[k]-v)*x/(x-y)))
   if(y>=0)out.push(b)
 }
 return out
}
function pave(m,mesh,plaza){
 const [coords,index]=mesh
 m.frame()
 function polygon(p){
   for(let i=2;i<p.length;i++){
     const [x,y]=p[0],[u,v]=p[i-1],[a,b]=p[i]
     const det=(u-x)*(b-y)-(v-y)*(a-x)
     if(Math.abs(det)<.00001)continue
     const points=det<0?[p[0],p[i-1],p[i]]:[p[0],p[i],p[i-1]]
     for(const [x,z] of points){
       const [l,t]=local(lib,x,z)
       m.pos.push(x,plaza?deck:grade(x,z)+.014,z)
       if(plaza)m.col.push(-11,l/7,t/7)
       else m.col.push(-3,x/4.2,z/4.2)
     }
   }
 }
 for(let k=0;k<index.length;k+=3){
   const poly=index.slice(k,k+3).map(i=>coords.slice(i*2,i*2+2))
   if(plaza){polygon(poly);continue}
   const x=poly.map(p=>p[0]),z=poly.map(p=>p[1])
   for(let i=Math.floor(Math.min(...x)/3);i<Math.max(...x)/3;i++){
     const u=i*3,q=clip(clip(poly,x=>x-u),x=>u+3-x)
     for(let j=Math.floor(Math.min(...z)/3);j<Math.max(...z)/3;j++){
       const v=j*3,t=clip(clip(q,(x,z)=>z-v),(x,z)=>v+3-z)
       if(t.length<3)continue
       polygon(clip(t,(x,z)=>u+v+3-x-z))
       polygon(clip(t,(x,z)=>x+z-u-v-3))
     }
   }
 }
}
function pack(m){
 const n=m.pos.length
 if(n!==m.col.length||n%9!==0||!m.pos.every(Number.isFinite)||!m.col.every(Number.isFinite))throw Error('invalid college model')
 for(let i=0;i<n;i+=9){
   // Project via the building axes rather than world axes, so the masonry
   // courses and slate do not run diagonally across the sloped roofs.
   const stone=m.col[i]===1&&m.col[i+1]===0&&m.col[i+2]>0&&m.col[i+2]<.001
   const roof=m.col[i]===0&&m.col[i+1]>.98&&m.col[i+1]<1&&m.col[i+2]===1
   if(!stone&&!roof)continue
   const p=[0,3,6].map(k=>[...local(chap,m.pos[i+k],m.pos[i+k+2]),m.pos[i+k+1]-base])
   const width=k=>Math.max(...p.map(v=>v[k]))-Math.min(...p.map(v=>v[k]))
   const axis=stone?(width(0)>width(1)?0:1):p[0][2]===p[1][2]&&Math.abs(p[1][1]-p[0][1])<.02?0:1
   for(let j=0;j<3;j++){
     const k=i+j*3
     m.col[k]=stone?-9:-10
     m.col[k+1]=p[j][axis]/(stone?5.4:3.61)
     m.col[k+2]=p[j][2]/(stone?5.4:2.64)
   }
 }
 const packed=Buffer.from(Float32Array.from(m.pos.concat(m.col)).buffer)
 const size=Buffer.alloc(4);size.writeUInt32LE(packed.length)
 console.log(n/9,'triangles',packed.length,'bytes')
 return [size,packed]
}
oldChapel(chapel,details);duBois(library,details)
pave(library,paths.plaza,true);pave(details,paths.walks,false)
const trees=gardens(details),foot=crossing(details,trees)
write('Unity/Assets/Resources/CollegeTrees.json',JSON.stringify({trees,foot},(k,v)=>typeof v==='number'?+v.toFixed(4):v))
write('Unity/Assets/Resources/College.bytes' ,Buffer.concat([library,chapel,details,bromery()].flatMap(pack)))
write('Unity/Assets/StreamingAssets/Amherst/college.bin',Buffer.from(data.buffer))
stoneMaps()
