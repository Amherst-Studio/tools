// From project root. To verify the player input also, pass --assets Unity/Assets
// or the corresponding directory under a staged build. No writes.
import {readFileSync as read} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {parseArgs} from 'node:util'
import assert from 'node:assert/strict'
const {values:{assets}}=parseArgs({options:{assets:{type:'string'}}})
const url=name=>pathToFileURL(resolve(name))
const {Model}=await import(url('src/models.js'))
const {trim4571}=await import(url('scripts/field/east/trim.mjs'))
const {height}=await import(url('scripts/graded-height.mjs'))
const {record,openings}=JSON.parse(read('scripts/field/east/record.json'))
const {x,z,yaw,base}=record,c=Math.cos(yaw),s=Math.sin(yaw)
const bytes=f=>Buffer.from(Float32Array.from(f).buffer)
const run=detail=>{
 const m=trim4571(new Model(),record,openings,detail)
 assert.deepEqual(m.point(1,2,3),[1,2,3])
 assert(m.pos.length>0&&m.pos.length===m.col.length&&m.pos.length%9===0&&m.pos.every(Number.isFinite)&&m.col.every(Number.isFinite))
 return {xyz:bytes(m.pos),rgb:bytes(m.col),f:m.pos.length/9}
}
const {xyz,rgb,f}=run(true),repeat=run(true),simple=run(false)
assert(xyz.equals(repeat.xyz)&&rgb.equals(repeat.rgb)&&simple.f>0)
const hash=createHash('sha256').update(xyz).update(rgb).digest('hex')
const local=(x0,y0,z0)=>[(x0-x)*c+(z0-z)*s,y0-base,(z0-z)*c-(x0-x)*s]
function face(data,i){return [0,12,24].map(k=>[0,4,8].map(j=>data.readFloatLE(36*i+j+k)))}
const stats={f,hash,minimumCross:Infinity,door:0,garage:0,curtains:0,minimumGlass:1,clearWidth:Infinity,soffit:Infinity,lintel:Infinity,apron:Infinity}
const faces=[]
for(let i=0;i<f;i++){
 const world=face(xyz,i),points=world.map(p=>local(...p)),inks=face(rgb,i)
 const [a,b,c]=points
 const [x,y,z]=b.map((v,j)=>v-a[j]),[X,Y,Z]=c.map((v,j)=>v-a[j])
 const n=Math.hypot(y*Z-z*Y,z*X-x*Z,x*Y-y*X)
 assert(n>1e-5,'Zero HDRP normal '+i)
 stats.minimumCross=Math.min(n,stats.minimumCross)
 const kind=inks.every(([r])=>r===-8)?'window':inks.every(([r,g,b])=>r===1&&g===1&&b===0)?'metal':'trim'
 if(kind==='window'){
   assert.equal(new Set(inks.map(p=>Math.floor(p[1]))).size,1)
   const key=Math.floor(inks[0][1]);assert(key>=0&&key<251)
   assert(inks.every(([,u,v])=>u-key>.0009&&u-key<.9991&&(v===0||v===1)))
   stats.curtains++
 }else assert(inks.every(p=>p.every(n=>n>=0&&n<=1)))
 const o=points[0]
 if(kind==='metal')stats[o[0]<0?'door':'garage']++
 faces.push({points,kind})
 for(const [j,[u,h,v]] of points.entries()){
   if(u>=3.469&&u<=8.371&&v>3.15&&v<3.25&&h<.16){
     const [x,y,z]=world[j]
     stats.apron=Math.min(stats.apron,y-height(x,z)-.026)
   }
   const dist=Math.abs(u-openings[0].u)
   if(v>3.94&&v<4.79&&dist<.98){
     if(h<2.95)stats.clearWidth=Math.min(stats.clearWidth,dist*2)
     if(dist<.44)stats.soffit=Math.min(stats.soffit,h-.48)
   }
 }
}
assert.equal(stats.door,2)
assert.equal(stats.garage,16)
assert.equal(stats.curtains,56)
assert(stats.apron>.002&&stats.apron<.006)
assert(stats.clearWidth>1.041&&stats.clearWidth<1.043)
// The soffit crosses the axis, even when its four vertices lie outside
// the clear corridor. Evaluate its downward-facing triangles on that axis.
for(const {points} of faces){
 const [a,b,c]=points.map(([x,y,z])=>[x,z,y])
 const det=area(a,b,c)
 if(det<1e-7)continue
 for(let n=0;n<12;n++){
   const p=[openings[0].u,3.845+.075*n]
   const u=area(a,b,p),v=area(b,c,p),w=area(c,a,p)
   if(Math.min(u,v,w)<-1e-10)continue
   const h=(v*a[2]+w*b[2]+u*c[2])/det
   // The door cornice is at the door, behind a 240 mm player radius.
   const region=p[1]<openings[0].v+.24?'lintel':'soffit'
   if(h>1.95)stats[region]=Math.min(stats[region],h-.48)
 }
}
assert(stats.soffit>2.60&&stats.soffit<2.62&&Math.abs(stats.lintel-2.2445)<.001)
// Cast samples inward through the measured aperture and test the nearest
// front-facing surface, not just the existence of panes behind opaque walls.
function area(a,b,p){return (b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])}
for(const [i,o] of openings.entries()){
 const C=Math.cos(o.a),S=Math.sin(o.a)
 const wall=([x,y,z])=>[(x-o.u)*C+(z-o.v)*S,y-o.y,(z-o.v)*C-(x-o.u)*S]
 const visible=[]
 for(const {points,kind} of faces){
   if(!points.some(([x,y,z])=>Math.abs(y-o.y-o.h/2)<o.h+.3&&Math.hypot(x-o.u,z-o.v)<o.w+.2))continue
   const local=points.map(wall),denom=area(...local)
   if(denom>1e-7&&local.some(p=>p[2]>-.164&&p[2]<.22))visible.push({local,kind,denom})
 }
 let seen=0,total=0
 for(let j=0;j<24;j++)for(let k=0;k<24;k++){
   const p=[o.w*((j+.5)/24-.5),o.h*(k+.5)/24]
   if(o.type==='garage'&&p[1]<.08)continue
   let depth=-Infinity,label
   for(const {local:[a,b,c],kind,denom} of visible){
     const u=area(a,b,p),v=area(b,c,p),w=area(c,a,p)
     if(Math.min(u,v,w)<-1e-10)continue
     const z=(u*c[2]+v*a[2]+w*b[2])/denom
     if(z>depth&&z<.225){depth=z;label=kind}
   }
   assert(depth>-.164,'Gap in '+i+' at '+p)
   if(label==='metal'||label==='window'){
     assert.equal(label,o.type==='window'?'window':'metal')
     seen++
   }
   total++
 }
 if(o.type==='window')stats.minimumGlass=Math.min(stats.minimumGlass,seen/total)
 else stats[o.type+'Glass']=seen/total
 assert(seen/total>({door:.105,window:.40,garage:.05}[o.type]),'Obscured glass '+i)
}
if(assets){
 const packet=read(join(assets,'Resources/Cherry.bytes'))
 const head=4+8*packet.readUInt32LE(),half=(packet.length-head)/2
 const index=packet.indexOf(xyz)
 assert(index>=head&&(index-head)%36===0&&index+xyz.length<=head+half&&packet.lastIndexOf(xyz)===index,'Missing or duplicated 4571 details')
 assert(packet.subarray(index+half,index+half+rgb.length).equals(rgb),'4571 glass and finish')
 stats.firstFace=(index-head)/36
}
console.log(stats)
