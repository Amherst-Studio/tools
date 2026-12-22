// Restrained wear inside driveway polygons only. Curved sealed joints,
// stone chips and windrows are baked with the near houses. No new
// renderer, physics surface, or additional draw call per driveway.
import {curbGap} from './house-sites.mjs'
import {sidewalk} from './path-clearance.mjs'
import {random} from '../src/geo.js'
import {driveGap} from './loop-sites.mjs'
import {height} from './graded-height.mjs'

export function weatherApron(m,drive){
 const lot=drive.surface.grain||drive.surface,rng=random(lot.id*37801),pick=a=>a[Math.floor(rng()*a.length)]
 const inside=(x,z,pad)=>driveGap(lot,x,z)<-pad&&curbGap(x,z)>.58+pad&&
    (!lot.walk||driveGap(lot.walk,x,z)>pad)&&!sidewalk(x,z,pad)
 const colors=['#a9803a','#795232','#8e6432','#b98637','#8e4831','#855937','#aa6332']
 const stone=['#6a6155','#645b50','#5c5148','#857965','#897562']
 const point=(x,z,y=.033)=>[x,height(x,z)+y,z]
 // Short joint repairs run through part of a turnout. Vary widths
 // and taper their ends, avoiding mechanical stripes across the lot.
 function joint(x,z,t,steps,r,branch){
   let left,right
   for(let j=0;j<=steps;j++){
      if(!inside(x,z,.13)){left=right=null}
      else{
         const w=r*(.76+rng()*.47)*Math.min(1,(j+.3)/2,(steps-j+.4)/2)
         const dx=-w*Math.sin(t),dz=w*Math.cos(t)
         const a=point(x+dx,z+dz),b=point(x-dx,z-dz)
         if(left)m.quad(left,a,b,right,branch?'#343230':'#2a292a')
         left=a;right=b
         if(!branch&&rng()<.098)joint(x,z,t+(rng()<.5?-1:1)*(.46+rng()),5+Math.floor(6*rng()),.006,true)
      }
      t+=(rng()-.5)*.36
      const turn=t+(rng()-.5)*.64,len=.107+rng()*.147
      x+=Math.cos(turn)*len;z+=Math.sin(turn)*len
   }
 }
 m.frame()
 for(let j=0;j<(lot.id%3)+1;j++){
   const k=8+Math.floor(rng()*16),[x,z,a,b]=drive.edges[k]
   joint(x-.83*a,z-.83*b,Math.atan2(b,a)+(rng()-.5)*.79,19,.012+rng()*.008,false)
 }
 for(const [a,b] of lot.lines){
   const dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)
   if(l<.055)continue
   const side=driveGap(lot,(a.x+b.x)*.5+.04*dz/l,(a.z+b.z)*.5-.04*dx/l)<0?1:-1
   for(let j=0;j<l*1.4;j++){
      const c=rng(),wind=rng()>.76,n=wind?11:3
      for(let k=0;k<n;k++){
         const f=c+.6*(rng()-.5)/l,d=(.034+.46*rng()**3)*side
         const x=a.x+f*dx+d*dz/l,z=a.z+f*dz-d*dx/l
         const leaf=wind&&rng()>.3,w=leaf?.036+.039*rng():.008+.019*rng()
         if(!inside(x,z,w))continue
         m.frame(...point(x,z,.034+rng()*.003),rng()*6.28)
         if(leaf){
            const tint=pick(colors),A=[0,.003,-w],B=[0,.014,.34*w],C=[0,.007,1.26*w]
            for(let s of [-1,1]){
               const edge=[s*w*.72,0,-w*.12]
               m.tri(A,B,edge,tint);m.tri(edge,B,[s*w,.004,w*.56],tint)
               m.tri([s*w,.004,w*.56],B,C,tint)
            }
         }else m.tri([-w,0,-.7*w],[0,w*.45,w],[w,.001,0],pick(stone))
      }
   }
 }
 m.frame()
}
