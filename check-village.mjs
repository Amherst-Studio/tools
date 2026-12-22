// Regression for the service-way clashes found in the old compact entry kit.
// Locate each replacement's vertices, materials and solids in the actual tile.
// Sample the lower mesh edges and the whole collision perimeter at <=10 cm.
import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {inflateSync} from 'node:zlib'
import {homeAt} from './house-sites.mjs'
import {Model} from '../src/models.js'
import {siteMesh,marketCar} from './village.mjs'
import {lineWidth} from './widths.mjs'
import {geography,project} from '../src/geo.js'
import map from './map-native.mjs'
import sites from '../src/village-sites.json' with {type:'json'}
import plan from '../src/village-plan.json' with {type:'json'}
import rules from '../Unity/Assets/Resources/RoadRules.json' with {type:'json'}
const player=process.argv.includes('--player')
const dir=(player?'Amherst.app/Contents/Resources/Data/':'Unity/Assets/')+'StreamingAssets/Amherst/'
const world=read(dir+'world.bin'),idx=JSON.parse(read(dir+'index.bin'))
const geo=geography(map),out='output/entries-study/'
mkdirSync(out,{recursive:true})
const original=sites.original.issues
const results=[]
assert.equal(original.length,12)
assert.equal(plan.profiles.length,9)
for(const [id,,width] of plan.profiles)assert.deepEqual(rules.profile[id][3],width)
for(const {x,z,gap:old} of original){
 const h=homeAt.get([x,z].join())
 assert(h&&h.village===results.length)
 const id=h.village
 const key=[Math.floor(x/144),Math.floor(z/144)].join(),[o,l]=idx[key]
 const tile=inflateSync(world.subarray(o,o+l)),end=tile.readUInt32LE()+4
 const [items,boxes]=JSON.parse(tile.subarray(4,end))
 assert(!items.some(([i,X,,Z])=>i>=24&&x===X&&z===Z))
 const mesh=new Model()
 siteMesh(mesh,h,[])
 const start=end+288*288*4,half=(tile.length-start)/2
 const bytes=a=>Buffer.from(Float32Array.from(a).buffer)
 const pos=bytes(mesh.pos),col=bytes(mesh.col)
 const at=tile.subarray(start,start+half).indexOf(pos)
 assert(pos.length>0&&at>=0&&at%36===0,h.name+' geometry')
 assert(tile.subarray(start+at+half,start+at+half+col.length).equals(col),h.name+' material')
 // Include neighbouring cells at the margins.
 const lines=new Set()
 for(const a of [-24,0,24])for(const b of [-24,0,24])
   for(const line of geo.local(x+a,z+b).lines)if(line.t>=0&&project(x,z,line.a,line.b).d<45)lines.add(line)
 let min=99,xy,samples=0
 function segment(X,Z,u,v){
   const n=Math.max(1,Math.ceil(Math.hypot(u-X,v-Z)*10))
   for(let j=0;j<=n;j++){
     samples++
     const a=X+(u-X)*j/n,b=Z+(v-Z)*j/n
     for(const l of lines){
       const q=project(a,b,l.a,l.b),d=q.d-lineWidth(l,q)/2
       if(d<min){min=d;xy=h.local(a,b).map(t=>+t.toFixed(3))}
     }
   }
 }
 for(let [u,v,w,d,r] of h.rects){
   assert(boxes.some(([a,b,c,e,f])=>a===u&&b===v&&w===c&&d===e&&r===f),h.name+' collision')
   const corners=[[-1,-1],[-1,1],[1,1],[1,-1]].map(([a,b])=>[u+.5*(w*a*Math.cos(r)-d*b*Math.sin(r)),v+.5*(w*a*Math.sin(r)+d*b*Math.cos(r))])
   corners.forEach((p,k)=>segment(...p,...corners[(k+1)%4]))
 }
 if(id===0){
   const row=marketCar(h)
   assert(items.some(r=>r.every((v,k)=>v===row[k])&&r.length===row.length))
   const [,a,,b,yaw,w,,length]=row
   const corners=[[-1,-1],[-1,1],[1,1],[1,-1]].map(([i,j])=>[a+w*i*Math.cos(yaw)-2.43*length*j*Math.sin(yaw),b+w*i*Math.sin(yaw)+2.43*length*j*Math.cos(yaw)])
   corners.forEach((p,k)=>segment(...p,...corners[(k+1)%4]))
 }
 const solid=min;min=99
 for(let i=0;i<pos.length;i+=36)for(let j=0;j<3;j++){
   const a=i+12*j,b=i+12*((j+1)%3)
   if(Math.min(pos.readFloatLE(a+4),pos.readFloatLE(b+4))>h.base+2.4)continue
   segment(pos.readFloatLE(a),pos.readFloatLE(a+8),pos.readFloatLE(b),pos.readFloatLE(b+8))
 }
 assert(samples>0&&min<99&&solid<99)
 const result={id,name:h.name,record:h.record,old,triangles:pos.length/36,solids:h.rects.length,samples,solid:+solid.toFixed(3),gap:+min.toFixed(3),location:xy}
 results.push(result)
 console.log(id,h.name,'before',old,'solid',result.solid,'mesh',result.gap,xy)
}
write(out+(player?'player':'bake')+'.json',JSON.stringify(results,null,2)+'\n')
assert(results.every(r=>r.solid>.30&&r.gap>.30),'review lane conflicts')
