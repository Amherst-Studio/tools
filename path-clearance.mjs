import {onFrontage} from './frontage-surfaces.mjs'
import plan from '../src/lane-fronts.json' with {type:'json'}
import {inside,clamp} from '../src/geo.js'
const rings=plan.walks.map(([,path])=>{
 const xs=path.map(p=>p[0]),zs=path.map(p=>p[1])
 return [path.flat(),Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]
})
export function sidewalk(x,z,d=.32){
 return rings.some(([p,l,a,r,b])=>{
   if(x<l-d||x>r+d||z<a-d||z>b+d)return false
   if(inside(x,z,p))return true
   for(let i=2;i<p.length;i+=2){
      const u=p[i]-p[i-2],v=p[i+1]-p[i-1],a=x-p[i-2],b=z-p[i-1],s=clamp((u*a+v*b)/(u*u+v*v||1))
      if((a-s*u)**2+(b-s*v)**2<d*d)return true
   }
   return false
 })
}
export function mailSite(h,gap){
 const d=h.drive,[x,z]=d.mail
 if(d.surveyed){
   const {lip:[a,b],axis:[u,v],shared}=d.surface
   const first=shared===undefined?1:-1
   for(const t of [1.25,1.6,1.92,2.42,3,3.65,4.3,5.05,6,7.12])for(const s of [first,-first]){
     for(let q=2.31;q<6.9;q+=.19){
       const X=a+v*s*q-u*t,Z=b-u*s*q-v*t
       if(!onFrontage(X,Z,.69)&&!sidewalk(X,Z,.49)&&gap(X,Z)>.98&&
          !plan.hardware.some(([,,x,z])=>Math.hypot(X-x,Z-z)<1.25))return h.local(X,Z)
     }
   }
   throw Error('No open verge at '+h.id)
 }
 for(let k=0;k<34;k++)for(const sign of k?[1,-1]:[1]){
   const p=[x,z+k*.125*sign],q=h.world(...p)
   if(!sidewalk(...q,.43)&&gap(...q)>.79&&d.line.every(([a,b,w])=>Math.hypot(a-p[0],b-p[1])>w+.22))return p
 }
 throw Error('No space beside driveway at site '+h.id)
}
