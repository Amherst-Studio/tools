// Source widths and PCI are the July 2021 observations published in
// Amherst_PCI_2022. Keep the grading and paint untouched. No tire
// collision mesh is emitted by this pass.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {deflateRawSync,inflateSync} from 'node:zlib'
import {accessRepairs} from './park/access-repairs.mjs'
import {lawns} from './front-lawns.mjs'
import {evidence} from './widths.mjs'
import {random,clamp,mix} from '../src/geo.js'
import town from '../src/town-records.json' with {type:'json'}
import rules from '../Unity/Assets/Resources/RoadRules.json' with {type:'json'}
import map from './map-native.mjs'
const root='Unity/Assets/StreamingAssets/Amherst/',out='output/pavement-study/'
const world=fs.readFileSync(root+'world.bin'),index=JSON.parse(fs.readFileSync(root+'index.bin'))
const ROAD=map.roads.filter(r=>r[1]>=0)
const marks=new Map(),scores=new Map(town.widths.map(([id,name,w,pci])=>[id,pci]))
const n=146,typical=67,tiles=new Map(),events=[],stations=new Map()
const ids=new Set()
let observed=0,skipped=0
function section(road,d){
 const a=road.matches
 if(!a.length)return
 let lo=0,hi=a.length-1
 while(lo<hi){
    const m=(lo+hi)>>1
    if(a[m][0]<d)lo=m+1
    else hi=m
 }
 const v=a[lo],h=a[Math.max(0,lo-1)]
 const s=Math.abs(v[0]-d)<Math.abs(h[0]-d)?v:h
 return Math.abs(s[0]-d)<=s[3]/2+.075?s[2]:undefined
}
// Quantify support before interpolating any adjacent colors.
for(const r of evidence){
 for(const [,,,ds]of r.matches)observed+=ds
 for(const [,,fid]of r.matches)ids.add(fid)
 let records=[]
 for(let i=1;i<r.dist.length;i++){
    const x=r.p[i*2-2],z=r.p[i*2-1],dx=r.p[i*2]-x,dz=r.p[i*2+1]-z,d=Math.hypot(dx,dz)
    if(d<.001)continue
    const w=Math.max(r.profile[i-1],r.profile[i])*.5+2
    const seg={x,z,u:dx/d,v:dz/d,d,at:r.dist[i-1],lo:r.profile[i-1]*.5,hi:r.profile[i]*.5,r,
        x0:Math.min(x,x+dx)-w,z0:Math.min(z,z+dz)-w,x1:Math.max(x,x+dx)+w,z1:Math.max(z,z+dz)+w}
    records.push(seg)
    for(let j=Math.floor(seg.z0/144);j<=Math.floor(seg.z1/144);j++)for(let k=Math.floor(seg.x0/144);k<=Math.floor(seg.x1/144);k++){
       if(!index[[k,j]])continue
       const key=k+','+j
       if(!tiles.has(key))tiles.set(key,[])
       tiles.get(key).push(seg)
    }
 }
 stations.set(r.id,records)
}
function frame(id,s){
 const list=stations.get(id)
 const a=list.find(a=>s<=a.at+a.d)||list.at(-1)
 const t=clamp((s-a.at)/a.d)
 return [a.x+a.u*t*a.d,a.z+a.v*t*a.d,Math.atan2(a.v,a.u),mix(a.lo,a.hi,t)]
}
function condition(key){
 const lines=tiles.get(key)||[],[u,v]=key.split(',').map(Number)
 const first=u*144-.5,top=v*144-.5
 const data=Buffer.alloc(n*n*4),weights=new Float32Array(n*n).fill(Infinity)
 for(const l of lines){
   const a=Math.max(0,Math.ceil(l.x0-first)),b=Math.min(n-1,Math.floor(l.x1-first))
   const c=Math.max(0,Math.ceil(l.z0-top)),d=Math.min(n-1,Math.floor(l.z1-top))
   for(let i=c;i<=d;i++)for(let j=a;j<=b;j++){
      const k=i*n+j,X=first+j-l.x,Z=top+i-l.z
      const t=clamp(X*l.u+Z*l.v,0,l.d),offset=Math.hypot(X-l.u*t,Z-l.v*t)
      const half=mix(l.lo,l.hi,t/l.d),margin=half-offset
      if(margin<-.6||offset>=weights[k])continue
      const fid=section(l.r,l.at+t)
      // The town line goes into the island. Its last match on actual
      // pavement is at the entrance. Keep the loop wear inferential.
      let score=scores.get(fid)??typical
      if(!fid&&l.r.loop&&l.at+t>1015)score=55
      const main=rules.profile[l.r.id],lanes=main[1]||2
      let interval=Math.min(3.47,(half*2-.87)/lanes)
      const track=lanes%2===1?Math.round(offset/interval)*interval:interval*(.5+Math.floor(offset/interval))
      // Samples are globally positioned, including a shared gutter.
      data[4*k]=Math.round(255*clamp((100-score)/72))
      data[4*k+1]=Math.round(255*clamp(.59+margin*.51))
      data[4*k+2]=Math.round(255*clamp((margin+1)/5))
      data[4*k+3]=Math.round(255*clamp(1-Math.abs(Math.abs(offset-track)-.82)))
      weights[k]=offset
   }
 }
 return data
}
const cache=new Map()
function paved(x,z){
 const i=Math.floor(x/144),j=Math.floor(z/144),key=i+','+j
 if(!index[key])return false
 let p=cache.get(key)
 if(!p){
    const [off,size]=index[key],dec=inflateSync(world.subarray(off,off+size))
    const first=4+dec.readUInt32LE()
    cache.set(key,p=dec.subarray(first,first+288*288*4))
    if(cache.size>34)cache.delete(cache.keys().next().value)
 }
 const k=4*(Math.floor((x-i*144)*2)+288*Math.floor((z-j*144)*2))
 return p[k]>=79&&p[k]<=89&&p[k+1]===86&&p[k+2]===101
}
// Draping uses the terrain's 3 m lattice and constant x+z half-plane test.
// Both texture coordinates are interpolated along the same edge.
function split(poly,axis){
 for(;axis<3;axis++){
   const values=poly.map(p=>axis===2?p[0]+p[1]:p[axis])
   const cut=3*Math.ceil((Math.min(...values)+.000001)/3)
   if(cut>=Math.max(...values)-.000001)continue
   const below=[],above=[]
   for(let k=0;k<poly.length;k++){
      const j=(k+1)%poly.length,u=values[k],v=values[j],a=poly[k],b=poly[j]
      if(u<=cut)below.push(a)
      if(u>=cut)above.push(a)
      if((u<cut&&v>cut)||(u>cut&&v<cut)){
         const q=a.map((x,i)=>mix(x,b[i],(cut-u)/(v-u)))
         below.push(q);above.push(q)
      }
   }
   split(below,axis+1);split(above,axis);return
 }
 for(let i=1;i+1<poly.length;i++){
   const a=poly[0],b=poly[i],c=poly[i+1]
   const ox=Math.floor((a[0]+b[0]+c[0])/432),oz=Math.floor((a[1]+b[1]+c[1])/432),key=ox+','+oz
   const tri=[a,b,c].map(([x,z,u,v])=>[Math.round((x-144*ox)*450),Math.round((z-144*oz)*450),Math.round(u*65535),Math.round(v*65535)])
   const [q,r,s]=tri
   const area=(r[0]-q[0])*(s[1]-q[1])-(r[1]-q[1])*(s[0]-q[0])
   if(Math.abs(area)<3)continue
   if(!marks.has(key))marks.set(key,[])
   const buf=marks.get(key)
   for(let vert of area>0?tri:[q,s,r])for(let num of vert){
      assert(num>=0&&num<=65535)
      buf.push(num&255,num>>8)
   }
 }
}
const buckets=new Map()
function stamp(road,fid,type,x,z,a,length,width,origin='illustrated'){
 const h=Math.cos(a),v=Math.sin(a),r=Math.hypot(length,width)/2
 const point=(u,t)=>[x+h*length*(u-.5)-v*width*(t-.5),z+v*length*(u-.5)+h*width*(t-.5),
   (type%4+u)*.25,1-(Math.floor(type/4)+t)*.25]
 const m=Math.ceil(length/.21),k=Math.ceil(width/.21)
 for(let i=0;i<=m;i++)for(let j=0;j<=k;j++){
    const [e,n]=point(i/m,j/k)
    if(!paved(e,n)){skipped++;return false}
 }
 const col=Math.floor(x/10),row=Math.floor(z/10)
 for(let i=col-1;i<=col+1;i++)for(let j=row-1;j<=row+1;j++)
   for(const [u,t,b]of buckets.get([i,j].join())||[])if(Math.hypot(u-x,t-z)<r+b+.34)return false
 const key=[col,row].join()
 if(!buckets.has(key))buckets.set(key,[])
 buckets.get(key).push([x,z,r])
 split([point(0,0),point(1,0),point(1,1),point(0,1)],0)
 events.push({road,fid,pci:scores.get(fid),type,x,z,a,length,width,origin})
 return true
}
// Spring 2025 MassGIS, local reference image x=555..773, south=-1186..-968.
// Estimate the two circular returns and three visible cross-joints. The
// ironwork is inferred. No image samples are included in the runtime.
const mapped=[
 [12,684.05,-1040.15,-.11,1.33,1.33],
 [13,647.08,-1070.55,1.37,1.23,1.23],
 [15,656.33,-1097.83,.713,5.38,1.19],
 [4,666.93,-1041.17,1.97,4.41,1.32],
 [6,704.55,-1099.39,-.74,4.27,1.3]
]
for(const item of mapped)if(!stamp(717,null,...item,'aerial estimate'))console.log('Review aerial feature',item)
accessRepairs(stamp)
const nodes=ROAD.flatMap(([,,p])=>[p.slice(0,2),p.slice(-2)])
const avoid=[...rules.bars,...nodes]
for(const r of evidence){
 const local=avoid.filter(([x,z])=>Math.abs(x-r.p[0])<r.length+24&&Math.abs(z-r.p[1])<r.length+24)
 const rng=random(912732+Math.imul(r.id,747911))
 const side=()=>rng()>.5?1:-1
 for(let s=8+12*rng();s<r.length-6;){
    const fid=section(r,s),score=scores.get(fid),loop=r.loop&&s>1015
    const age=clamp((98-(score??(loop?56:90)))/62)
    const [u,v,a,half]=frame(r.id,s)
    s+=(7+rng()*16)*(1.72-1.17*age)
    if(!fid&&!loop||rng()>Math.min(1,.098+age*1.53))continue
    if(local.some(([x,z])=>(x-u)**2+(z-v)**2<11*11)||half<2.3)continue
    const choice=rng(),x=Math.cos(a),z=Math.sin(a)
    let type,angle=a+(rng()-.5)*.08,length,width,offset=0
    if(choice<.185){
       type=Math.floor(4*rng())
       length=1.01+2.71*rng();width=.49+1.62*rng()
       if(type===2){length=1.8+3.7*rng();width=.53+.4*rng()}
       offset=side()*(.45+rng()*(half-1.82))
    }else if(choice<.46){
       type=8+Math.floor(4*rng());length=1.21+1.83*rng();width=.79+rng()*.75
       offset=side()*(half-.97-rng()*.81)
       angle+=.3*side()
    }else{
       type=choice>.83?14+Math.floor(2*rng()):4+Math.floor(4*rng())
       if(rng()<.51){
          angle+=Math.PI/2+(rng()-.5)*.36
          length=(half*2-1.22)*(.55+rng()*.42);width=.95+rng()*1.16
          offset=(half-length/2-.66)*side()*rng()
       }else{
          length=2.1+rng()*4.7;width=1.11+1.32*rng()
          offset=side()*(half-1.48)*(.24+rng()*.74)
       }
    }
    stamp(r.id,fid,type,u-z*offset,v+x*offset,angle,length,width,loop?'loop estimate':'illustrated')
 }
}
const buffers=[Buffer.from('PCI2')],all=new Set([...tiles.keys(),...marks.keys(),...lawns.keys()])
let triangles=0
for(const key of all){
 const [i,j]=key.split(',').map(Number),tri=Buffer.from(marks.get(key)||[])
 assert(index[key],key)
 const field=condition(key),lot=lawns.get(key)||Buffer.alloc(0)
 const payload=deflateRawSync(Buffer.concat([field,lot,tri]),{level:6})
 const row=Buffer.alloc(16)
 row.writeInt16LE(i);row.writeInt16LE(j,2);row.writeInt32LE(payload.length,4);row.writeInt32LE(tri.length,8);row.writeInt32LE(lot.length,12)
 buffers.push(row,payload);triangles+=tri.length/24
}
const bin=Buffer.concat(buffers)
const report={source:'Town of Amherst PCI 2022, surveyed July 2021',matchedFields:ids.size,matchedMetres:+observed.toFixed(2),
    yardTiles:lawns.size,evaluatedWays:evidence.length,tiles:all.size,meshes:marks.size,triangles,features:events.length,
    estimated:events.filter(e=>e.origin==='aerial estimate').length,rejectedOutside:skipped,bytes:bin.length}
console.log(report)
fs.mkdirSync(out,{recursive:true})
fs.writeFileSync(out+'condition.json',JSON.stringify(report,null,2)+'\n')
fs.writeFileSync(out+'details.json',JSON.stringify(events,(k,v)=>typeof v==='number'?+v.toFixed(5):v))
fs.writeFileSync(root+'surface.bin',bin)

