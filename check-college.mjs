// Verify the native data, including material assignments and elevation
// along pedestrian seams. Web geometry is deliberately independent.
import {readFileSync as read} from 'node:fs'
import assert from 'node:assert/strict'
import {inflateSync} from 'node:zlib'
import {lib,tower,belfry,chap,world,grade,local,core,solids,water,data,deck} from './college-site.mjs'
import survey from '../src/college-survey.json' with {type:'json'}
import {height} from './graded-height.mjs'
const src='Unity/Assets/StreamingAssets/Amherst/',art='Unity/Assets/Resources/'
const [pos,n,size]=JSON.parse(read(src+'index.bin'))[core]
const cell=inflateSync(read(src+'world.bin').subarray(pos,pos+n))
const [items,boxes,labels]=JSON.parse(cell.subarray(4,4+cell.readUInt32LE(0)))
assert.equal(cell.length,size)
assert.equal(cell.length,4+cell.readUInt32LE(0)+288*288*4)
assert.deepEqual(boxes,solids)
assert(!items.length&&!labels.length)
const [X,Z]=world(lib,...tower)
assert(Math.hypot(X+1090.11,Z-17.98)<.05)
assert(survey.roof.count>5000&&Math.abs(water+29.08)<.01)
assert(read(src+'college.bin').equals(Buffer.from(data.buffer)))
for(let i=0;i<97;i++)for(let j=0;j<145;j++){
 const x=i*3-1152,z=j*3-144,k=(i+97*j)*2
 if(i===0||i===96||j===0||j===144)assert(Math.abs(data[k]-height(x,z))<.0001,'grid seam')
 if(data[k+1]>0)assert(data[k]<water)
}
const models=read(art+'College.bytes')
let offset=0,walkArea=0
for(const name of ['Library','Chapel','Grounds','Bromery']){
 const bytes=models.readUInt32LE(offset);offset+=4
 const f=new Float32Array(models.buffer,models.byteOffset+offset,bytes/4)
 offset+=bytes
 assert.equal(bytes%72,0)
 const materials={},mid=f.length/2
 let high=-100,at
 for(let k=0;k<mid;k+=9){
   const [r,g,b]=f.subarray(mid+k,mid+k+3)
   const kind=r<0?r:r===1&&g===0&&b===1?'brick':'other'
   materials[kind]=(materials[kind]||0)+1
   if(kind===-3&&name==='Grounds'){
     const [x,,z,u,,v,p,,q]=f.subarray(k,k+9)
     const cross=(u-x)*(q-z)-(p-x)*(v-z)
     assert(cross<=.0003)
     walkArea-=cross/2
   }
   for(let j=k;j<k+9;j+=3){
     const x=f[j],y=f[j+1],z=f[j+2]
     if(y>high){high=y;at=[x,z]}
     if(kind===-3&&name==='Grounds')assert(Math.abs(y-grade(x,z)-.014)<.001,'paving off terrain')
     if(kind===-11)assert(Math.abs(y-deck)<.0001,'plaza surface')
   }
 }
 assert(f.every(Number.isFinite))
 if(name==='Library'){
   assert(materials.brick>300&&!materials[-9]&&materials[-11])
   assert(high>75&&high<76)
 }else if(name==='Chapel'){
   assert(materials[-9]>120&&materials[-10]>8)
   const [x,z]=local(chap,...at)
   assert(Math.hypot(x-belfry[0],z-belfry[1])<.12&&Math.abs(high-survey.finial)<.01)
 }
 console.log(name,bytes/72,'triangles, high point',high.toFixed(2),materials)
}
assert.equal(models.length,offset)
assert(Math.abs(walkArea-8541)<2)
console.log('Walk area',Math.round(walkArea),'m². Plaza and two tower positions checked.')
// Measure every road touching the six site tiles at sub-metre intervals.
// Rebuild the grade only under pedestrian surfaces and the shoreline.
import map from '../src/map.json' with {type:'json'}
let sampled=0,worst=0,spot
for(const [id,[name,type,p]] of map.roads.entries()){
 if(type<0)continue
 for(let k=2;k<p.length;k+=2){
    const x=p[k-2],z=p[k-1],dx=p[k]-x,dz=p[k+1]-z
    if(Math.max(x,x+dx)<-1152||Math.min(x,x+dx)>-864||Math.max(z,z+dz)<-144||Math.min(z,z+dz)>288)continue
    const len=Math.hypot(dx,dz),count=Math.max(1,Math.ceil(len*2))
    if(!len)continue
    for(let j=0;j<=count;j++)for(let d=-2;d<=2;d++){
      const u=x+j*dx/count-d*dz/len,v=z+j*dz/count+d*dx/len
      const change=Math.abs(grade(u,v)-height(u,v))
      sampled++
      if(change>worst){worst=change;spot=[id,u,v,d]}
    }
 }
}
console.log(sampled,'lane samples. Largest elevation difference',worst,'at',spot)
assert(sampled>1000&&worst<.005)
// Keep all studio and gallery geometry clear of the pedestrian bridges.
// An axis-aligned replacement box used to envelop the island.
import {artsCell,footprints} from './bromery.mjs'
import {inside} from '../src/geo.js'
const [start,bytes]=JSON.parse(read(src+'index.bin'))[artsCell]
const raw=inflateSync(read(src+'world.bin').subarray(start,start+bytes))
const [instances,forms]=JSON.parse(raw.subarray(4,4+raw.readUInt32LE(0)))
assert.deepEqual(forms,footprints)
assert(!instances.some(row=>row[1]===-893.8))
const footprint=(X,Z)=>forms.some(([x,z,w,d,a,polygon])=>{
 if(polygon.length)return inside(X,Z,polygon)
 const c=Math.cos(a),s=Math.sin(a),u=X-x,v=Z-z
 return Math.abs(u*c+v*s)<w/2&&Math.abs(v*c-u*s)<d/2
})
const {foot}=JSON.parse(read(art+'CollegeTrees.json'))
for(const row of foot.links){
 const [x,z,y,u,v,h]=row
 for(let i=0;i<=100;i++){
    const t=i/100
    assert(!footprint(x+(u-x)*t,z+(v-z)*t))
    assert(y+t*(h-y)>water+.89)
 }
 assert(Math.abs((x< -950?y-grade(x,z):h-grade(u,v)))<.05)
}
for(const p of foot.bank)assert(!footprint(...p))
assert(!footprint(-881.79,222.35)&&footprint(-882,211.5))
console.log('Bromery perimeter and',forms.length-1,'studio piers clear of both bridges.')
