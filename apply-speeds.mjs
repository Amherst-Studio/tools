// Bake town zones separately for each travel direction. The GIS lines
// commonly lie a few meters on either side of the OSM street center.
import town from '../src/town-speeds.json' with {type:'json'}
import {inside,roadWidth} from '../src/geo.js'
const townPoint=([x,z])=>town.town.some(p=>inside(x,z,p))
const suffix={STREET:'ST',ROAD:'RD',LANE:'LN',AVENUE:'AVE',DRIVE:'DR'}
const nameOf=n=>n.toUpperCase().replace(/\w+$/,a=>suffix[a]||a)
function path(p){
 const parts=[]
 for(let j=2;j<p.length;j+=2){
   const x=p[j-2],z=p[j-1],u=p[j]-x,v=p[j+1]-z,d=Math.hypot(u,v)
   if(d>.01)parts.push([x,z,u/d,v/d,d])
 }
 return parts
}
function dist(x,z,a,b,u,v,length){
 const t=Math.max(0,Math.min(length,(x-a)*u+(z-b)*v))
 const i=x-a-u*t,j=z-b-v*t
 return i*i+j*j
}
export function bakeSpeeds(roads,profile,marker,clearance){
 const groups=new Map(),streets=[],zones=[]
 for(const [mph,n,p] of town.zones){
   if(!groups.has(n))groups.set(n,[])
   for(const part of path(p))groups.get(n).push([...part,mph])
 }
 // Inside the town use the actual sign inspections, not evenly spaced
 // replicas. Keep separate OSM-derived boards outside the town boundary.
 for(let i=marker.length-1;i>=0;i--)if(townPoint(marker[i]))marker.splice(i,1)
 for(const [id,[name,type,p]] of roads.entries()){
   if(!type||!name)continue
   const parts=path(p)
   if(!parts.length)continue
   let townRoad=false
   const n=nameOf(name)
   const source=groups.get(n)||[]
   const samples=[]
   for(const [x,z,u,v,d] of parts){
     if(!townPoint([x+u*d*.5,z+v*d*.5]))continue
     townRoad=true
     streets.push([x,z,u,v,d,id])
     if(!source.length)continue
     const count=Math.ceil(d/7)
     for(let j=0;j<count;j++){
       const k=d*(j+.5)/count
       let a=x+u*k,b=z+v*k,limits=[]
       for(let side of [1,-1]){
         let best=16*16,limit=0
         for(const [e,f,i,h,s,mph] of source){
            const align=side*(u*i+v*h)
            if(Math.abs(align)<.46)continue
            const score=dist(a,b,e,f,i,h,s)+(align<0?110:0)
            if(score<best){best=score;limit=mph}
         }
         limits.push(limit||profile[id][2]||25)
       }
       samples.push([+a.toFixed(1),+b.toFixed(1),+u.toFixed(3),+v.toFixed(3),...limits])
     }
   }
   if(!townRoad)continue
   // The town adopted 25 mph in 2024. Remove an old generic 30 mph
   // from residential streets unless supported by a special speed zone.
   if(type===1&&(!profile[id][2]||profile[id][2]===30))profile[id][2]=25
   if(!samples.length)continue
   const value=samples[0][4]
   if(samples.every(a=>a[4]===value&&a[5]===value))profile[id][2]=value
   else zones.push([id,samples])
 }
 for(const [x,z,face,limit,post] of town.signs){
    // FACING indicates the observer's side of the sign. Rotate the
    // board to the nearest street tangent but preserve that compass side.
    const a=[0,-1,0,1][face],b=[1,0,-1,0][face]
    let best=Infinity,axis=[a,b]
    for(const [e,f,u,v,d,id] of streets){
       const dot=a*u+b*v
       const score=dist(x,z,e,f,u,v,d)+42*(1-Math.abs(dot))
       if(score>=best||Math.abs(dot)<.45)continue
       best=score;axis=[u*Math.sign(dot),v*Math.sign(dot)]
    }
    let px=x,pz=z
    if(clearance([x,z])<.51){
       let score=-Infinity
       for(let i=-7;i<=7;i+=.5)for(let j=-7;j<=7;j+=.5){
         let s=Math.min(.91,clearance([x+i,z+j]))-.121*Math.hypot(i,j)
         if(s>score){score=s;px=x+i;pz=z+j}
       }
    }
    marker.push([px,pz,...axis,limit,post])
 }
 return zones
}
