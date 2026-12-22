import {cobble,drawBanks} from './pond-plants.mjs'
import {random} from '../src/geo.js'
import site from '../src/pond-shore.json' with {type:'json'}
import {Y,barGap,bank,jackson,near} from './pond-bank.mjs'
import {sample} from './pond-cover.mjs'
export function reeds(layer){
 drawBanks()
 const r=random(17732)
 const s=layer('Cushman Brook · sedge islands',2,735)
 const fringe=layer('Jackson Trail · grasses and goldenrod',2,426)
 const b=layer('Shoreline · driftwood',0,475)
 const stone=layer('Shoreline · glacial cobbles',3,474)
 function tuft(m,x,y,z,height,width,variant){
    const a=r()*6
    for(let j=0;j<2;j++){
      const angle=a+j*1.571,dx=width*.5*Math.cos(angle),dz=width*.5*Math.sin(angle)
      const tilt=.16*(r()-.5)*height,h=height*(.94+r()*.14)
      const q=(variant&4)+(variant+j)%4
      for(let [u,v] of [[-1,0],[1,0],[1,1],[1,1],[-1,1],[-1,0]]){
         m.pos.push(x+dx*u+tilt*v,y+v*h,z+dz*u+tilt*v)
         m.col.push(0,((q%4)+.5+u*.498)*.25,(q<4?.5:0)+.001+.498*v)
      }
    }
 }
 function sedge(x,z,h){
   const y=Y(x,z)
   if(y< -29.28||y> -28.38)return
   tuft(s,x,y-.109,z,h*1.25+.17,h*1.61+.46,(r()*3+Math.sin(x*.15)*1.2+4)&3)
 }
 for(let j=1;j<jackson.length;j++){
   const [x,z]=jackson[j-1],[u,v]=jackson[j],L=Math.hypot(u-x,v-z)
   for(let k=0;k<L*(j<5?6.8:1.8);k++){
      const t=r(),side=r()<.5?-1:1,d=side*((j<5?2.35:1.5)+r()**1.7*(j<5?6:1.6))
      const e=x+t*(u-x)-(v-z)*d/L,f=z+t*(v-z)+(u-x)*d/L
      if(sample(e,f)>.15||sample(e,f,1)>.16||sample(e,f,2)>.06||bank(e,f)<.58)continue
      const size=.234+.481*r()**2
      for(let n=0;n<4;n++){
        const a=e+.78*(r()-.5),b=f+.78*(r()-.5)
        if(sample(a,b)>.23||sample(a,b,2)>.07||near(a,b,site.entry.points).d<5.1)continue
        if(j<5&&side<0&&Math.sin(a*.42+b*.55)<.44)continue
        tuft(fringe,a,Y(a,b)-.083,b,size*(.67+r()*.64),size*1.44,4+(r()*3.22|0))
      }
   }
 }
 for(let i=0;i<11000;i++){
   const x=-191+r()*145,z=-2999+r()*84
   if(sample(x,z,3)<.21||Y(x,z)< -29.16)continue
   const patch=.67+.19*Math.cos(z*.455+x*.125)+.1*Math.cos(x*.6-z*.3)
   sedge(x,z,patch*(.61+r()*.85))
 }
 for(let i=0;i<275;i++){
   let x=-160+r()*13,z=-2984+r()*32
   if(barGap(x,z)<1)sedge(x,z,.44+r()*.62)
 }
 for(let j=0;j<340;j++){
    const x=-378+r()*20,z=-3034+r()*38
    const d=bank(x,z)
    if(d<.15||d>3.36&&r()<.91)continue
    const w=.05+.195*r()**3
    cobble(stone,x,Y(x,z)-w*.064,z,w,w*.41,w*.78,r)
 }
 // Alternating rock fragments and occasional bleached branch ends.
 for(let j=5;j<jackson.length-1;j++){
   const [x,z]=jackson[j],[u,v]=jackson[j+1],L=Math.hypot(u-x,v-z)
   for(let t=0;t<1;t+=(r()*.72+.38)/L){
      const d=1.59+.28*r(),a=x+t*(u-x)-(v-z)*d/L,c=z+t*(v-z)+(u-x)*d/L,w=.19+r()**2*.481
      if(r()<.51||bank(a,c)<.12)continue
      cobble(stone,a,Y(a,c)-.09,c,w,w*(.49+r()*.39),w*.91,r)
   }
 }
 for(let [x,z,ux,uz] of [[-366,-3008,3.8,4],[-366.7,-3026,1.8,-4],[-135,-2998,-6.2,2],[-106,-2980,8.6,-6],[-166,-2959,6.7,1],[-258.5,-3133.8,4.2,.61],[-267,-3133,7.2,1.46]]){
   let y=Math.max(Y(x,z),-29)+.083
   const dy=Math.max(Y(x+ux,z+uz),-29)+.058-y
   const p=f=>[x+ux*f,y+f*dy,z+uz*f]
   b.rod(p(0),p(1),.131,.063,'#706052',10)
   b.rod(p(.32),[x+ux*.56-uz*.14,p(.56)[1]+.31,z+uz*.56+ux*.14],.08,.024,'#837965',8)
   b.rod(p(.72),[x+ux*.89+uz*.32,p(.89)[1]+.1,z+uz*.89-ux*.32],.061,.019,'#726550',7)
 }
}
