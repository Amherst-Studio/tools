// Independent height checks using the shipped player's three-metre grid,
// including the approach ramps, the second driving layer and lower roads.
import fs from 'node:fs'
import {strict as assert} from 'node:assert'
import {inflateRawSync} from 'node:zlib'
import {join} from 'node:path'
import inventory from '../src/road-bridges.json' with {type:'json'}
const root=process.argv[2]||'Unity/Assets/StreamingAssets/Amherst'
const bin=f=>fs.readFileSync(join(root,f+'.bin'))
const {bridges,vertices}=JSON.parse(bin('overpasses'))
const {roads}=JSON.parse(bin('routes')),mesh=bin('girders')
const raw=bin('survey'),grades=bin('grading'),tiles=new Map(),changes=new Map()
for(let k=0;k<grades.length;k+=4612)tiles.set(grades.readInt32LE(k),k+4)
for(let i=0;i<vertices.length;i+=2)changes.set(vertices[i],vertices[i+1]*.001)
function h(x,z,patch=true){
 let u=(x+10800)/3,v=(z+9300)/3,a=Math.floor(u),b=Math.floor(v)
 function y(i,j){
   const id=i+11000*j
   if(patch&&changes.has(id))return changes.get(id)
   const q=2*((i>>1)+5500*(j>>1))
   const r=q+2*(i%2),s=q+11000*(j%2)
   const alt=.0125*(raw.readInt16LE(q)+raw.readInt16LE(r)+raw.readInt16LE(s)+raw.readInt16LE(s+r-q))-95
   const t=tiles.get(Math.floor(i/48)+Math.floor(j/48)*256)
   return alt+(t?grades.readInt16LE(t+(i%48+j%48*48)*2)*.001:0)
 }
 u-=a;v-=b
 return u+v<=1?y(a,b)*(1-u-v)+y(a+1,b)*u+y(a,b+1)*v:y(a+1,b+1)*(u+v-1)+y(a+1,b)*(1-v)+y(a,b+1)*(1-u)
}
function center(b,t){
 const a=b.trace
 let v=a[1]
 for(let i=2;i<a.length;i+=2){
  v=a[i-1]+(a[i+1]-a[i-1])*Math.max(0,Math.min(1,(t-a[i-2])/(a[i]-a[i-2])))
  if(t<=a[i])break
 }
 return v
}
const results=[],graphs=[]
assert.equal(bridges.length,27)
for(let b of bridges){
 let record=inventory.records[b.way]
 assert.equal(record.number,b.number)
 assert.equal(record.width,b.width)
 assert.equal(record.length,b.length)
 const data=inflateRawSync(mesh.subarray(b.start,b.start+b.size))
 assert.equal(data.length,b.raw)
 assert.equal(data.length%72,0)
 if(b.id===1817||b.id===1824){
   const profile=[]
   for(let t=-75;t<=75;t+=.5){
     const d=t*Math.sign(b.u),w=center(b,d)
     const x=b.x+b.u*d-b.v*w,z=b.z+b.v*d+b.u*w
     profile.push([t,h(x,z,false),Math.abs(d)>b.end?h(x,z):b.datum+b.slope*d,h(x,z)])
   }
   graphs.push({id:b.id,length:b.length,width:b.width,name:b.name,profile,roads:b.crossings.filter(q=>q.road!==224).map(q=>Math.sign(b.u)*q.t)})
 }
 let road=roads[b.id]
 assert(road?.[1]>0)
 let peak=0,dip=0,gap=0,lower=0,oldGrade=0,grade=0,delta=0,total=0,seam=0,hits=0
 const point=(t,w)=>[b.x+b.u*t-b.v*(w+center(b,t)),b.z+b.v*t+b.u*(w+center(b,t))]
 for(let w of [-2.73,-1.5,0,1.5,2.73]){
   let last,old,prior
   for(let t=-b.end-42;t<=b.end+42;t+=.5){
     const [x,z]=point(t,w)
     const original=h(x,z,false),surface=h(x,z)
     const on=Math.abs(t)<=b.end
     const y=on?b.datum+b.slope*t:surface
     if(on)peak=Math.max(peak,surface-y)
     if(Math.abs(t)===b.end)gap=Math.max(gap,Math.abs(surface-y))
     if(t===0)dip=Math.max(dip,y-original)
     if(last!==undefined){
       const g=(y-last)*200
       oldGrade=Math.max(oldGrade,Math.abs(original-old)*200)
       grade=Math.max(grade,Math.abs(g))
       if(prior!==undefined)delta=Math.max(delta,Math.abs(g-prior))
       if(Math.abs(Math.abs(t)-b.end)<2.5&&prior!==undefined)seam=Math.max(seam,Math.abs(g-prior))
       prior=g
     }
     total++;last=y;old=original
   }
 }
 let headroom=100,curve=0
 for(let k=0;k<b.under.length;k+=5){
  let [x,z,dx,dz]=b.under.slice(k,k+4)
  let len=Math.hypot(dx,dz)
  for(let w of [-2.5,0,2.5]){
   let last,prev
   for(let s=0;s<=len;s+=.5){
     let a=x+(s*dx-w*dz)/len,c=z+(s*dz+w*dx)/len,t=(a-b.x)*b.u+(c-b.z)*b.v
     if(Math.abs(t)>b.end+25||Math.abs((c-b.z)*b.u-(a-b.x)*b.v)>b.half+29){last=prev=undefined;continue}
     let y=h(a,c)
     if(Math.abs(t)<b.end&&Math.abs((c-b.z)*b.u-(a-b.x)*b.v-center(b,t))<=b.half){
        hits++;headroom=Math.min(headroom,b.datum+b.slope*t-y-.981)
     }
     if(last!==undefined){
       let g=(y-last)*200
       lower=Math.max(lower,Math.abs(g))
       if(prev!==undefined)curve=Math.max(curve,Math.abs(g-prev))
       prev=g
     }
     last=y
   }
  }
 }
 results.push({road:b.id,name:b.name,number:b.number,hits,total,oldGrade,grade,delta,lower,curve,seam,headroom,peak,gap,dip})
}
const pretty=JSON.parse(JSON.stringify(results,(k,v)=>typeof v==='number'?+v.toFixed(4):v))
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(pretty,null,2)+'\n')
if(process.argv[4])fs.writeFileSync(process.argv[4],JSON.stringify(graphs)+'\n')
console.table(pretty.map(({name,number,hits,total,...r})=>r))
for(const r of results){
 assert(r.hits>0)
 assert(r.peak<.01,'terrain above deck '+r.road)
 assert(r.gap<.003,'seam '+r.road)
 assert(r.headroom>3.05,'low underpass '+r.road)
 assert(r.grade<8&&r.lower<9,'approach grade '+r.road)
 assert(r.seam<.9&&r.delta<1&&r.curve<3,'abrupt grade change '+r.road)
}
