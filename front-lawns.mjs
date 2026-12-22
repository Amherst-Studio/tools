// Half-metre frontage field. Evaluate in metres in each house's frame, with
// one extra row either side of every tile so adjacent bakes sample identically.
// No parcel boundaries, vehicle paths or collision surfaces are exported here.
import map from './map-native.mjs'
import {edgeWidth} from './widths.mjs'
import {homeAt} from './house-sites.mjs'
import {loopSites,driveGap} from './loop-sites.mjs'
import {clamp,random} from '../src/geo.js'
export const lawns=new Map()
const n=290
function edge(d,w){let t=clamp(d/w);return t*t*(3-2*t)}
function write(i,j,yard,dry,stripe,contact){
 for(let z=Math.floor((j-1)/288);z<=Math.floor((j+1)/288);z++)
 for(let x=Math.floor((i-1)/288);x<=Math.floor((i+1)/288);x++){
    const key=x+','+z
    if(!lawns.has(key))lawns.set(key,Buffer.alloc(n*n*4))
    const pixels=lawns.get(key),k=4*(i-288*x+1+(j-288*z+1)*n)
    pixels[k+3]=Math.max(pixels[k+3],Math.round(255*contact))
    if(pixels[k]>=Math.round(255*yard))continue
    pixels[k]=Math.round(255*yard)
    pixels[k+1]=Math.round(255*dry)
    pixels[k+2]=Math.round(127.5*(1+stripe))
 }
}
for(const h of [...homeAt.values(),...loopSites.values()]){
 const r=random(h.id*135991+7211),angle=r()*.35+(h.id%2?1.54:-.11)
 const dx=Math.cos(angle),dz=Math.sin(angle),offset=r()*5,dry=r(),pitch=1.89+r()*.85
 const left=Math.min(-13,...h.parts.map(b=>b[0]-4.5)),right=Math.max(13,...h.parts.map(b=>b[2]+4.5))
 const depth=Math.max(h.nearLocal[1],h.drive?.line.at(-1)[1]||0)+3.7
 const back=Math.min(-10,...h.parts.map(b=>b[1]-2.4))
 const bounds=[[left,back],[right,back],[right,depth],[left,depth]].map(p=>h.world(...p))
 if(h.drive)for(let [u,v,w]of h.drive.line)for(let s of [-1,1])for(let t of [-1,1])
    bounds.push(h.world(u+s*(w+4),v+t*(w+4)))
 if(h.drive?.surveyed)for(const [x,z] of h.drive.surface.ring)bounds.push([x-4,z-4],[x+4,z+4])
 const xs=bounds.map(p=>p[0]),zs=bounds.map(p=>p[1])
 const l=Math.floor(Math.min(...xs)*2),b=Math.floor(Math.min(...zs)*2),a=Math.ceil(Math.max(...xs)*2),t=Math.ceil(Math.max(...zs)*2)
 const runs=h.drive?.line.slice(1).map(([u,v,w],i)=>{
    let [x,z,d]=h.drive.line[i],p=u-x,q=v-z
    return [x,z,p,q,1/(p*p+q*q||1),d,w-d]
 })||[]
 for(let j=b;j<=t;j++)for(let i=l;i<=a;i++){
    const [u,v]=h.local((i+.5)/2,(j+.5)/2)
    let yard=edge(Math.min(right-u,u-left,v-back,depth-v),3.95)
    let closest=100
    for(let [x,z,p,q,weight,d,f] of runs){
       let e=u-x,n=v-z
       if(Math.abs(e)>10||Math.abs(n)>10)continue
       const w=clamp((e*p+n*q)*weight)
       // Curved aprons use a perpendicular offset. Standard drives are
       // extruded along the local X axis, therefore project along Z.
       if(!h.drive.edges&&q>0&&n>=0&&n<=q)closest=Math.min(closest,Math.abs(e-p*n/q)-d-f*n/q)
       else closest=Math.min(closest,Math.hypot(e-p*w,n-q*w)-d-f*w)
    }
    if(h.drive?.surface){
       // Preserve the bed on the through lane, beyond the driveway lip.
       const border=driveGap(h.drive.surface,(i+.5)/2,(j+.5)/2)
       if(h.drive.surveyed||border<=.5||closest>-.3)closest=border
    }
    yard=Math.max(yard,edge(4-closest,2.1))
    if(yard<.002)continue
    let wall=100
    for(let [x,z,y,w] of h.parts)wall=Math.min(wall,Math.hypot(Math.max(x-u,u-y,0),Math.max(z-v,v-w,0)))
    if(h.annex){
       const {part:[l,t,r,b],angle}=h.annex,c=Math.cos(angle),s=Math.sin(angle)
       const a=u*c+v*s,d=v*c-u*s
       wall=Math.min(wall,Math.hypot(Math.max(l-a,a-r,0),Math.max(t-d,d-b,0)))
       yard=Math.max(yard,edge(5-wall,2))
    }
    const contact=Math.max(1-edge(wall,1.64),.75*(1-edge(closest,.98)))
    const stripe=Math.sin((u*dx+v*dz+offset)*pitch)
    // Leave land-cover infill on lots without a modeled driveway.
    if(!h.drive)yard*=h.infill?.88:.39
    write(i,j,yard,dry,stripe,contact)
 }
}
// The older impervious-surface raster extends several metres past the
// gutters. Tie the gap between frontage masks to the road, retaining the
// modeled drive, path, water and asphalt layers above the verge.
for(const [id,[name,t,path]] of map.roads.filter(r=>r[1]>=0).entries()){
 if(![684,717,910,965,995].includes(id))continue
 if(!['Sheerman Lane','Cherry Lane','Weaver Circle','Emily Lane'].includes(name))throw Error('Check local lane IDs')
 for(let k=2;k<path.length;k+=2){
    const x=path[k-2],z=path[k-1],u=path[k],v=path[k+1],dx=u-x,dz=v-z,d2=dx*dx+dz*dz
    if(x>=649.7&&z===-1088.3)break
    const pad=14
    for(let i=Math.floor((Math.min(x,u)-pad)*2);i<2*(Math.max(x,u)+pad);i++)
    for(let j=Math.floor((Math.min(z,v)-pad)*2);j<2*(Math.max(z,v)+pad);j++){
       const a=(i+.5)/2-x,b=(j+.5)/2-z,w=clamp((a*dx+b*dz)/(d2||1))
       const gap=Math.hypot(a-w*dx,b-w*dz)-edgeWidth(t,path,k,w)*.5
       if(gap>8||gap< -2)continue
       const mix=edge(8-gap,4.45)*edge(2+gap,1.6)*.986
       if(mix<.002)continue
       write(i,j,mix,.47,0,.57*edge(1.07-Math.abs(gap-.1),.9))
    }
 }
}
