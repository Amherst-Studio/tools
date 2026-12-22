// After fitting the shared terrain, check the actual triangle planes used by
// the game. A small number of sharp slope changes survive the plane fit,
// particularly where a service road crosses a bank or enters a bridge.
// Relax *only* patches near these changes, and keep 3DEP and XY intact.
import {terrain} from './terrain.mjs'
import {clamp} from '../src/geo.js'
import {edgeWidth} from './widths.mjs'
const stride=11000
const key=(u,v)=>Math.floor(u/48)+256*Math.floor(v/48)
const index=(u,v)=>u%48+48*(v%48)
export function smoothBanks(roads,grades){
 const raw=(u,v)=>terrain(u*3-10800,v*3-9300)+.001*(grades.get(key(u,v))?.[index(u,v)]||0)
 const weight=new Map()
 function h(x,z){
   const X=(x+10800)/3,Z=(z+9300)/3,u=Math.floor(X),v=Math.floor(Z),a=X-u,b=Z-v
   return a+b<1?raw(u,v)*(1-a-b)+raw(u+1,v)*a+raw(u,v+1)*b:
       raw(u+1,v+1)*(a+b-1)+raw(u+1,v)*(1-b)+raw(u,v+1)*(1-a)
 }
 function flag(x,z,scale){
   const u=(x+10800)/3,v=(z+9300)/3
   for(let a=Math.floor(u-3);a<=u+3.5;a++)for(let b=Math.floor(v-3);b<=v+3.5;b++){
     if(a<2||a>=10997||b<2||b>=7797)continue
     const r2=(u-a)**2+(v-b)**2
     if(r2>12.25)continue
     const id=b*stride+a
     weight.set(id,Math.max(weight.get(id)||0,scale*clamp((12.25-r2)/8.25)))
   }
 }
 let sampled=0,triggered=0
 for(const [name,t,p] of roads){
   const prev=[0,0,0],slope=[0,0,0]
   let at=0,n=0
   for(let k=2;k<p.length;k+=2){
      const x=p[k-2],z=p[k-1],dx=p[k]-x,dz=p[k+1]-z,d=Math.hypot(dx,dz)
      if(d<.001)continue
      for(;at<d;at+=3){
        const a=x+dx*at/d,b=z+dz*at/d
        const lane=Math.min(1.77,.22*edgeWidth(t,p,k,at/d))
        let peak=0
        for(let j=0;j<3;j++){
           const v=(j-1)*lane
           const y=h(a-dz*v/d,b+dx*v/d),dy=y-prev[j]
           if(n>1)peak=Math.max(peak,Math.abs(dy-slope[j]))
           prev[j]=y;slope[j]=dy
        }
        if(n>1)sampled++
        if(peak>.088){
           triggered++
           flag(a-3*dx/d,b-3*dz/d,clamp((peak-.088)/.044))
        }
        n++
      }
      at-=d
   }
 }
 // A normalized 3x3 tent kernel keeps constant gradients and avoids
 // oscillating corrections along a grid diagonal. Do not diffuse off-bank.
 const initial=new Map(),pass=new Map(),next=new Map()
 for(const id of weight.keys()){
   const u=id%stride,v=(id-u)/stride
   for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
     const j=id+dz*stride+dx
     if(!initial.has(j))initial.set(j,raw(u+dx,v+dz))
   }
 }
 for(let k=0;k<6;k++){
   const at=id=>pass.get(id)??initial.get(id)
   for(const [id,w] of weight){
     const near=at(id-1)+at(id+1)+at(id+stride)+at(id-stride)
     const corner=at(id-stride-1)+at(id-stride+1)+at(id+stride-1)+at(id+stride+1)
     const fair=(2*near+corner)/12
     const before=initial.get(id)
     next.set(id,before+clamp((.78*(fair-before)+.12*(at(id)-before))*w,-.48,.48))
   }
   for(const [id,y] of next)pass.set(id,y)
 }
 let adjusted=0,peak=0
 for(const [id,y] of pass){
   const u=id%stride,v=(id-u)/stride,shift=Math.round(1000*(y-initial.get(id)))
   if(!shift)continue
   if(!grades.has(key(u,v)))grades.set(key(u,v),new Int16Array(2304))
   grades.get(key(u,v))[index(u,v)]+=shift
   adjusted++;peak=Math.max(peak,Math.abs(shift))
 }
 return {sampled,triggered,adjusted,maxMillimeters:peak}
}
