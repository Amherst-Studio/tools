// Check the packed instances rather than summaries from the model compiler.
import {readWayside} from './read-wayside.mjs'
import {sites,spans} from './wayside-data.mjs'
import {pages} from './read-public-walks.mjs'
import {width} from './widths.mjs'
import map from './map-native.mjs'
import {height} from './graded-height.mjs'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const root='Unity/Assets/StreamingAssets/Amherst'
const {points,spans:runs,kits,tiles}=readWayside()
assert.equal(points.size,sites.size)
assert(kits[3]<kits[0]/2&&kits[4]<kits[1]/2&&kits[5]<kits[2]/2)
const {sample}=pages()
const index=JSON.parse(readFileSync(root+'/index.bin'))
for(const k of tiles)assert(index[k])
const network=new Map(),key=(x,z)=>Math.floor(x/64)+','+Math.floor(z/64)
for(const [name,t,p] of map.roads){
 if(t<0)continue
 const w=width(t,name,p)
 for(let j=2;j<p.length;j+=2){
   const x=p[j-2],z=p[j-1],u=p[j],v=p[j+1],dx=u-x,dz=v-z,d=dx*dx+dz*dz
   if(d<.00001)continue
   const a=(Array.isArray(w)?w[j/2-1]:w)*.5,b=(Array.isArray(w)?w[j/2]:w)*.5
   const r=Math.max(a,b)+12
   for(let i=Math.floor((Math.min(x,u)-r)/64);i<=Math.floor((Math.max(x,u)+r)/64);i++)
    for(let k=Math.floor((Math.min(z,v)-r)/64);k<=Math.floor((Math.max(z,v)+r)/64);k++){
       const q=i+','+k
       if(!network.has(q))network.set(q,[])
       network.get(q).push([x,z,dx,dz,d,a,b])
    }
 }
}
let minPavement=Infinity,minSeparation=Infinity,lights=0,transformers=0
for(const [id,[x,z,a,bits]]of points){
 const [,type,u,v,c]=sites.get(id)
 assert.equal(['POLE','POLE-LT','LIGHT'][bits&3],type)
 assert(Math.hypot(x-u,z-v)<.001&&Math.abs(a-c)<.000001)
 assert(Math.max(...sample(x,z))<80,'walk at '+id)
 if((bits&3)!==0)lights++
 if(bits&4)transformers++
 const rows=network.get(key(x,z));assert(rows)
 let gap=Infinity
 for(const [l,h,dx,dz,d,r,s]of rows){
    const f=Math.min(1,Math.max(0,((x-l)*dx+(z-h)*dz)/d))
    gap=Math.min(gap,Math.hypot(x-l-f*dx,z-h-f*dz)-r-f*(s-r))
 }
 minPavement=Math.min(minPavement,gap)
 for(const [other,[p,q]]of points)if(other>id)minSeparation=Math.min(minSeparation,Math.hypot(p-x,q-z))
}
assert(minPavement>1.18&&minSeparation>10.5)
const plan=new Set(spans.map(q=>q.join())),links=new Map()
for(const [a,b] of runs){
 assert(plan.delete([a,b].join()),'unknown or duplicated connection')
 const u=points.get(a),v=points.get(b)
 assert.equal(sites.get(a)[5],sites.get(b)[5])
 assert(Math.cos(u[2]-v[2])>.82)
 for(let [x,y] of [[a,b],[b,a]]){
    const [p,q,t]=points.get(x),[l,m]=points.get(y)
    const end=x+':'+Math.sign((m-q)*Math.cos(t)-(l-p)*Math.sin(t))
    assert(!links.has(end),'duplicate lead at '+end)
    links.set(end,y)
 }
}
for(const row of plan){
 // Any rejected candidate must really dip below the design limit.
 const [a,b]=row.split(',').map(Number),[x,z]=points.get(a),[u,v]=points.get(b)
 const h=height(x,z),y=height(u,v),l=Math.hypot(u-x,v-z)
 let gap=Infinity
 for(let k=0;k<=200;k++){
    const t=k/200
    gap=Math.min(gap,h+(y-h)*t+6.572-.023*l*4*t*(1-t)-height(x+(u-x)*t,z+(v-z)*t))
 }
 assert(gap<4.91,'omitted span '+row)
}
const report={sites:sites.size,streets:new Set([...sites.values()].map(p=>p[5])).size,
    tiles:tiles.size,lights,transformers,circuits:runs.length,rejected:[...plan],minPavement,minSeparation}
console.log(report)
mkdirSync('output/wayside-study',{recursive:true})
writeFileSync('output/wayside-study/packed.json',JSON.stringify(report,null,2)+'\n')
