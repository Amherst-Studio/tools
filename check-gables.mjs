// Verify the geometry actually going to the renderer. A source fit alone
// misses the slope changes needed above door trim on some uphill lots.
import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {inflateSync} from 'node:zlib'
import {marketDormer} from './village.mjs'
import {homeTiles,curbGap} from './house-sites.mjs'
import district from '../src/cushman-roofs.json' with {type:'json'}
const player=process.argv.includes('--player')
const dir=(player?'Amherst.app/Contents/Resources/Data/':'Unity/Assets/')+'StreamingAssets/Amherst/'
const bytes=read(dir+'world.bin'),index=JSON.parse(read(dir+'index.bin'))
const cloud=process.argv.includes('--lidar')?Object.assign({},...['gables','cushman'].map(s=>JSON.parse(read('.cache/'+s+'/points.json')))):null
const root='output/entries-study/district/'
mkdirSync(root,{recursive:true})
const model=new Map(),instances=[],reports=[],roads={},gaps=[],blocked=[]
const round=n=>+n.toFixed(4)
function stats(values){
 const v=values.slice().sort((a,b)=>a-b)
 const q=p=>{
   const i=(v.length-1)*p,k=Math.floor(i)
   return round(v[k]+((v[k+1]??v[k])-v[k])*(i-k))
 }
 return {n:v.length,min:q(0),median:q(.5),p95:q(.95),max:q(1)}
}
for(const [k,houses] of homeTiles){
 if(!houses.some(h=>h.infill))continue
 const [pos,length]=index[k],data=inflateSync(bytes.subarray(pos,pos+length))
 const end=4+data.readUInt32LE(),[items,boxes]=JSON.parse(data.subarray(4,end))
 const start=end+288*288*4,n=(data.length-start)/2,roofs=[]
 for(let i=start;i<start+n;i+=36){
   const c=i+n
   if(data.readFloatLE(c)!==-1||data.readFloatLE(c+8)*4%1>=.5)continue
   roofs.push([0,12,24].map(j=>[0,4,8].map(b=>data.readFloatLE(i+j+b))))
 }
 let cursor=0
 for(const h of houses){
   const mesh=roofs.slice(cursor,cursor+4*h.parts.length)
   cursor+=mesh.length
   if(h.village===0){
     const peak=roofs.slice(cursor,cursor+4).flat()
     assert.equal(peak.length,12)
     const [l,t,r,b,,mid,top,slope]=marketDormer
     let ridge=0
     for(const [x,y,z] of peak){
       const [u,v]=h.local(x,z)
       assert(u>=l-.231&&u<=r+.231&&v>=t-.236&&v<=b+.236,'market raised roof extent')
       assert(Math.abs(y-h.base-top+Math.abs(v-mid)*slope)<.001,'market raised roof height')
       if(Math.abs(v-mid)<.001)ridge++
     }
     assert.equal(ridge,6)
     cursor+=4
   }
   if(!h.infill)continue
   for(const [i,[x,z,w,d,a]] of h.rects.entries()){
     assert(boxes.some(b=>b[0]===x&&b[1]===z&&b[2]===w&&b[3]===d&&b[4]===a),h.record+' collision')
     assert.equal(mesh.length,4*h.parts.length)
     const ridge=Math.max(...mesh.slice(i*4,i*4+4).flat().map(p=>p[1]))
     if(!i||(h.joint&&i===1))assert(Math.abs(ridge-h.base-h.parts[i][6])<.001,'ridge '+h.record)
     for(const tri of mesh.slice(i*4,i*4+4))for(const [u,y,v] of tri){
       assert(isFinite(y));gaps.push(curbGap(u,v))
     }
   }
   model.set(h,mesh)
 }
 assert.equal(cursor,roofs.length)
}
const cells=new Set()
for(const h of model.keys()){
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)cells.add([Math.floor(h.x/144)+i,Math.floor(h.z/144)+j].join())
}
for(const k of cells){
 if(!index[k])continue
 const [pos,n]=index[k],buf=inflateSync(bytes.subarray(pos,pos+n))
 instances.push(...JSON.parse(buf.subarray(4,4+buf.readUInt32LE()))[0])
}
function yAt([A,B,C],x,z){
 const u=B[0]-A[0],v=B[2]-A[2],a=C[0]-A[0],b=C[2]-A[2],D=u*b-a*v
 const s=((x-A[0])*b-(z-A[2])*a)/D,t=((z-A[2])*u-(x-A[0])*v)/D
 if(s<-.0001||t<-.0001||s+t>1.0001)return -Infinity
 return A[1]+s*(B[1]-A[1])+t*(C[1]-A[1])
}
let returns=0,unfitted=0
for(const [h,mesh] of model){
 const {record,x,z,road,parts,held,newFit,oldFit}=h
 assert(newFit>=.86&&h.median<=.4&&held>=12)
 roads[road]=(roads[road]||0)+1
 unfitted+=parts.filter(q=>q[9]===null).length
 const r={record,x,z,road,sections:parts.length,oldFit,newFit,fit:h.median}
 if(cloud){
   const sample=cloud[record]
   assert.equal(sample.length,held)
   const residuals=sample.map(([u,v,y],index)=>{
     const first=h.joint&&index>=h.joint?4:0
     const render=Math.max(...mesh.slice(first,first+4).map(t=>yAt(t,u,v)))
     assert(isFinite(render),'roof hole '+record)
     return Math.abs(render-y)
   })
   returns+=sample.length
   r.main=stats(residuals)
   if(h.joint){
     r.pair=[stats(residuals.slice(0,h.joint)),stats(residuals.slice(h.joint))]
     for(const wing of r.pair)assert(wing.n>=12&&wing.median<=.4,h.record+' wing')
   }
 }
 for(const [id,u,,v,yaw,sx,sy,sz]of instances){
   if(Math.abs(u-x)>32||Math.abs(v-z)>32)continue
   if(id>=24&&(id<44||id>=50)){assert(x!==u||z!==v);continue}
   const car=id>=44&&id<50
   if(!car&&sy<.35)continue
   const points=car?[-1,1].flatMap(s=>[-2.3,0,2.3].map(d=>[u+sx*(s*Math.cos(yaw)-d*Math.sin(yaw)),v+sz*(s*Math.sin(yaw)+d*Math.cos(yaw))])):[[u,v]]
   if(points.some(pt=>{
     const [a,b]=h.local(...pt)
     return parts.some(([l,t,r,d])=>a>l-.2&&a<r+.2&&b>t-.2&&b<d+.2)
   }))blocked.push([h.id,id,round(u),round(v)])
 }
 reports.push(r)
}
const report={build:player?'mac':'stage',roads,buildings:model.size,parts:reports.reduce((n,h)=>n+h.sections,0),unfitted,
 minEaveRoadGap:round(Math.min(...gaps)),priorFootprintIoU:stats(reports.map(a=>a.oldFit)),footprintIoU:stats(reports.map(a=>a.newFit)),
 ...(cloud?{returns,mainPlaneSiteMedians:stats(reports.map(a=>a.main.median))}:{}),blocked}
const records=new Set(district.homes.map(h=>h.record))
const subset=reports.filter(s=>records.has(s.record))
assert.equal(subset.length,records.size)
report.district={
 buildings:subset.length,streets:new Set(district.homes.map(h=>h.road)).size,
 paired:district.homes.filter(h=>h.joint).length,
 parts:subset.reduce((n,h)=>n+h.sections,0),
 previous:stats(subset.map(s=>s.oldFit)),outline:stats(subset.map(s=>s.newFit)),
 ...(cloud?{points:subset.reduce((n,h)=>n+h.main.n,0),error:stats(subset.map(s=>s.main.median))}:{})
}
assert.equal(report.district.paired,99)
console.log(report)
write(root+(player?'player':'scene')+'.json',JSON.stringify({report,sites:reports},null,2)+'\n')
assert.equal(report.buildings,134+715)
assert.equal(report.parts,325+1941)
assert(report.minEaveRoadGap>0)
if(cloud)assert(report.mainPlaneSiteMedians.max<=.4)
assert.equal(blocked.length,0,'review trunks or cars at new walls')
