// Technical map QA. Compare the actual raised concrete to the published
// plowing polylines. This is not a census of pedestrian routes. Campus
// paving, footpaths, asphalt and unplowed walks are distinct layers.
import {readFileSync as read} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {Color} from 'three'
import records from '../src/town-records.json' with {type:'json'}
import {height} from './graded-height.mjs'
const current=process.argv[2]||'Unity/Assets/StreamingAssets/Amherst'
const before=process.argv[3]
const tones=['#acaaa1','#ada89c','#b4afa6','#b8b3a9','#b2ada5'].map(c=>new Color(c).toArray().map(Math.fround))
const key=(x,z)=>x*65536+z
function load(directory,legacy){
 const index=JSON.parse(read(directory+'/index.bin')),bytes=read(directory+'/world.bin')
 const map=new Map()
 let triangles=0
 for(const [name,[start,n]] of Object.entries(index)){
    const [i,j]=name.split(',').map(Number)
    // Limits of the raised street layer plus one cell for overhang.
    if(i< -15||i>6||j< -11||j>14)continue
    const raw=inflateSync(bytes.subarray(start,start+n))
    const g=raw.subarray(4+raw.readUInt32LE(0)+288*288*4),offset=g.length/2
    for(let k=0;k<offset;k+=36){
       const r=g.readFloatLE(k+offset)
       if(legacy?!tones.some(([a,b,c])=>a===r&&b===g.readFloatLE(k+offset+4)&&c===g.readFloatLE(k+offset+8)):r!==-6)continue
       const pt=h=>[g.readFloatLE(h),g.readFloatLE(h+8),g.readFloatLE(h+4)]
       const v=[pt(k),pt(k+12),pt(k+24)]
       // Distinguish the former slab tops from curb stones with the
       // same color. Require the precise vertical offsets at all corners.
       if(legacy&&!v.every(([x,z,y])=>[.133,.137,.018,.022].some(d=>Math.abs(y-height(x,z)-d)<.0003)))continue
       const [[x,z],[a,b],[c,d]]=v,u=a-x,w=b-z,h=c-x,l=d-z,det=u*l-w*h
       if(Math.abs(det)<1e-7)continue
       const covers=(X,Z)=>{
          const dx=X-x,dz=Z-z
          const s=(dx*l-dz*h)/det,t=(u*dz-w*dx)/det
          return s>=0&&t>=0&&s+t<=1
       }
       triangles++
       for(let i=Math.floor(Math.min(x,a,c)/4);i<=Math.floor(Math.max(x,a,c)/4);i++)
       for(let j=Math.floor(Math.min(z,b,d)/4);j<=Math.floor(Math.max(z,b,d)/4);j++){
          const id=key(i,j)
          if(!map.has(id))map.set(id,[])
          map.get(id).push(covers)
       }
    }
 }
 if(legacy&&triangles!==23778*2)throw Error('Review prior inventory. Found '+triangles+' triangles')
 return (x,z)=>map.get(key(Math.floor(x/4),Math.floor(z/4)))?.some(fn=>fn(x,z))??false
}
const covers=load(current,false),prior=before?load(before,true):null
const sites=[
 ['All town records',()=>true],
 ['North Pleasant and Kellogg', (x,z)=>Math.abs(x+404)<34&&z>1290&&z<1500],
 ['Chestnut and the school drives',(x,z)=>Math.abs(x-337)<45&&Math.abs(z-775.5)<50],
 ['Strong Street by Wildwood',(x,z)=>x> -167&&x<231&&Math.abs(z-194-x*.146)<28],
 ['East Pleasant at Eastman Lane',(x,z)=>Math.abs(x+54)<40&&Math.abs(z+944)<95],
 ['Near the Cherry Lane loop',(x,z)=>Math.hypot(x-661,z+1050)<245]
].map(([label,inside])=>({label,inside,route:0,now:0,earlier:0}))
for(const [,p] of records.walks)for(let j=2;j<p.length;j+=2){
 const x=p[j-2],z=p[j-1],dx=p[j]-x,dz=p[j+1]-z
 const length=Math.hypot(dx,dz),n=Math.ceil(length/.25)
 for(let i=0;i<n;i++){
    const u=x+dx*(i+.5)/n,v=z+dz*(i+.5)/n,step=length/n
    const currentHit=covers(u,v),oldHit=prior?.(u,v)
    for(const site of sites)if(site.inside(u,v)){
       site.route+=step
       if(currentHit)site.now+=step
       if(oldHit)site.earlier+=step
    }
 }
}
const report=sites.map(({label,route,now,earlier})=>({
 area:label,routeMeters:+route.toFixed(1),insideMeters:+now.toFixed(1),
 ...(prior?{previousInsideMeters:+earlier.toFixed(1),changeMeters:+(now-earlier).toFixed(1)}:{})
}))
console.log(JSON.stringify({records:records.walks.length,maxStepMeters:.25,report},null,2))
