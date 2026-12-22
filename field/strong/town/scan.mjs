// node .cache/strong-town/scan.mjs > .cache/strong-town/packed.json
// No import of roads.mjs, no source generation, no Unity/network calls.
import {readFileSync as read} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const {default:map,survey}=await import(pathToFileURL(resolve('scripts/map-native.mjs')))
const rules=read('Unity/Assets/Resources/RoadRules.json')
const paint=read('Unity/Assets/StreamingAssets/Amherst/paint.bin')
const sha=data=>createHash('sha256').update(data).digest('hex')
const {bars,index,profile}=JSON.parse(rules)
const roads=map.roads.filter(r=>r[1]>=0)
assert.equal(profile.length,roads.length)
const coord=([x,z])=>[x,z],add=([x,z],[u,v],d=1)=>[x+u*d,z+v*d],sub=(a,b)=>add(a,b,-1)
const dot=([x,z],[u,v])=>x*u+z*v,cross=([x,z],[u,v])=>x*v-z*u
const dir=([x,z,u,v])=>[u,v],right=([x,z])=>[-z,x],norm=([x,z])=>Math.hypot(x,z)
const unit=p=>p.map(t=>t/norm(p)),dist=(a,b)=>norm(sub(a,b))
const area=p=>p.length<3?0:Math.abs(p.slice(1,-1).reduce((s,a,i)=>s+cross(sub(a,p[0]),sub(p[i+2],p[0])),0)/2)
function intersect(a,b){
 let p=a
 for(let i=0;i<b.length&&p.length>2;i++){
  const q=b[i],d=sub(b[(i+1)%b.length],q),out=[]
  for(let j=0;j<p.length;j++){
   const A=p[j],B=p[(j+1)%p.length],u=cross(d,sub(A,q)),v=cross(d,sub(B,q))
   if(u>=0)out.push(A)
   if(u*v<0)out.push(add(A,sub(B,A),u/(u-v)))
  }
  p=out
 }
 return area(p)
}
// Group split faces by exactly matched complete edges, not proximity or mere
// contact at a vertex. Repeated and overlapping independent drawings are
// distinct unless two share a complete edge on the same terrain cut.
function groups(faces){
 const p=faces.map((_,i)=>i),edges=new Map(),group=new Map()
 function find(i){while(i!==p[i]){p[i]=p[p[i]];i=p[i]}return i}
 for(let [i,t]of faces.entries()){
  for(let k=0;k<3;k++){
   const a=t.keys[k],b=t.keys[(k+1)%3],key=a<b?a+' '+b:b+' '+a
   if(edges.has(key))p[find(i)]=find(edges.get(key));else edges.set(key,i)
  }
 }
 for(let [i,t]of faces.entries()){
  const id=find(i)
  if(!group.has(id))group.set(id,[])
  group.get(id).push(t)
 }
 return [...group.values()]
}
function shape(faces){
 const pts=[...new Map(faces.flatMap(t=>t.keys.map((key,i)=>[key,t.p[i]]))).values()]
 let best={area:Infinity}
 const pt=pts.map(p=>sub(p,pts[0]))
 for(const {p}of faces)for(let k=0;k<3;k++){
  const d=sub(p[(k+1)%3],p[k]);if(norm(d)<.001)continue
  const u=unit(d),v=right(u),x=pt.map(r=>dot(r,u)),z=pt.map(r=>dot(r,v))
  const a=Math.min(...x),b=Math.max(...x),c=Math.min(...z),e=Math.max(...z)
  const w=b-a,h=e-c
  if(w*h<best.area)best={area:w*h,long:Math.max(w,h),short:Math.min(w,h),axis:w>h?u:v,
   center:add(add(pts[0],u,(a+b)/2),v,(c+e)/2)}
 }
 return {...best,fill:faces.reduce((s,t)=>s+area(t.p),0)/best.area,faces}
}
const tiles=new Map();let end=0
for(let [x,z,o,n]of index){assert.equal(end,o);assert(!(n%13));tiles.set(x+','+z,[o,n]);end+=n}
assert.equal(paint.length,end)
function nearby(b,r=15){
 const out=[]
 for(let x=Math.floor((b[0]-r)/144);x<=Math.floor((b[0]+r)/144);x++)
 for(let z=Math.floor((b[1]-r)/144);z<=Math.floor((b[1]+r)/144);z++){
  const [o,n]=tiles.get(x+','+z)||[0,0],u=x*57600-1600,v=z*57600-1600
  for(let i=o;i<o+n;i+=13){
   if(paint[i])continue
   if(Math.abs(u+paint.readUInt16LE(i+1)-400*b[0])>r*400||Math.abs(v+paint.readUInt16LE(i+3)-400*b[1])>r*400)continue
   const q=[i+1,i+5,i+9].map(j=>[u+paint.readUInt16LE(j),v+paint.readUInt16LE(j+2)])
   const p=q.map(([a,b])=>[a/400,b/400])
   if(area(p)<1e-10)continue
   if(cross(sub(p[1],p[0]),sub(p[2],p[0]))<0)p.reverse(),q.reverse()
   out.push({idx:i/13,p,keys:q.map(a=>a.join(','))})
  }
 }
 return out
}
const marked=survey.points.filter(([n,x,z,t])=>t.highway==='crossing'&& !['unmarked','informal'].includes(t.crossing)&&t['crossing:markings']!=='no')
const controls=[],unresolved=[]
const brief=s=>({center:s.center,axis:s.axis,long:s.long,short:s.short,fill:s.fill,faces:s.faces.map(t=>t.idx)})
for(const [i,b]of bars.entries()){
 if(b[5]===2)continue
 const d=unit(dir(b)),s=right(d),side=p=>dot(sub(p,b),s),depth=p=>dot(sub(p,b),d)
 const faces=nearby(b)
 const candidate=faces.filter(t=>t.p.every(p=>Math.abs(depth(p))<.231))
 let match=groups(candidate).map(shape).filter(r=>Math.abs(r.short-.455)<.007&&r.long>1&&Math.abs(dot(r.axis,s))>.9999&&Math.abs(depth(r.center))<.004&&r.fill>.98&&r.fill<1.015&&side(r.center)+r.long/2>1&&side(r.center)-r.long/2<.2)
 const ref={i,road:b[8],name:roads[b[8]][0],node:b[9],kind:b[5],cluster:b[6],phase:b[7],base:coord(b),dir:d,oneway:profile[b[8]][0]}
 // Wildwood's measured oblique stop joins the bicycle stripe at one
 // shared edge. Limit connected components to its measured .3048 m band.
 // The trigger lies on the outbound lane, off the painted midpoint.
 if(b[8]===809&&b[9]===-16){
   const a=[49.133,206.269],z=[55.814,203.82],u=unit(sub(z,a)),v=right(u),w=dist(z,a)
   const inBand=p=>Math.abs(dot(sub(p,a),v))<=.1546&&dot(sub(p,a),u)>=-.003&&dot(sub(p,a),u)<=w+.003
   const oblique=groups(faces.filter(t=>t.p.every(inBand))).map(shape).filter(r=>Math.abs(r.short-.3048)<.006&&Math.abs(r.long-w)<.008&&r.fill>.98&&r.fill<1.01)
   if(oblique.length){
     match=oblique
     ref.measured=true
     ref.triggerError=Math.abs(dot(sub(add(b,s,1.524),a),v))
   }
 }
 // Two oblique Harvard bars are centered on the playable inbound
 // wheel line. Keep the ordinary search for older two-mirror packets.
 if(b[8]===553&&(b[9]===6300399603||b[9]===6300399604)){
   const west=b[9]===6300399603
   const [center,dxDz,span]=west?[[587.378,1050.11089],-.225,2.46]:[[611.025,1050.36777],-.106,2.625]
   const u=unit([dxDz,1]),v=right(u)
   const inBand=p=>Math.abs(dot(sub(p,center),u))<=span/2+.002&&Math.abs(dot(sub(p,center),v))<=.2306
   const oblique=groups(faces.filter(t=>t.p.every(inBand))).map(shape).filter(r=>
     Math.abs(r.short-.4572)<.006&&Math.abs(r.long-span)<.007&&dist(r.center,center)<.004&&r.fill>.98&&r.fill<1.01)
   const residual=dist(add(b,s,1.34112),center)
   if(oblique.length&&residual<.002){
     match=oblique
     ref.measured=true
     ref.triggerError=residual
   }
 }
 // Whitney at Main. Two oblique lines tied to the actual inbound wheel
 // paths. The south line's station is inferred from partial observations.
 if((b[8]===473&&b[9]===6300399611)||(b[8]===963&&b[9]===6300399612)){
   const [center,dzDx]=b[8]===473?[[535.812922,1569.748],.0672]:[[536.105613,1590.94],.0758]
   const u=unit([1,dzDx]),v=right(u)
   const inBand=p=>Math.abs(dot(sub(p,center),u))<=1.162&&Math.abs(dot(sub(p,center),v))<=.2306
   const oblique=groups(faces.filter(t=>t.p.every(inBand))).map(shape).filter(r=>
     Math.abs(r.short-.4572)<.006&&Math.abs(r.long-2.32)<.008&&r.fill>.98&&r.fill<1.01)
   const residual=dist(add(b,s,1.408176),center)
   if(oblique.length&&residual<.002){
     match=oblique
     ref.junction=true
     ref.triggerError=residual
   }
 }
 if(match.length!==1){unresolved.push({...ref,candidates:groups(candidate).map(shape).filter(s=>s.long>.1).map(brief)});continue}
 const bar=match[0],own=new Set(bar.faces),others=faces.filter(t=>!own.has(t))
 const nearWalks=marked.filter(([id,x,z])=>dist(b,[x,z])<11).map(([id,x,z,t])=>({id,x,z,style:t['crossing:markings']||'yes',distance:dist(b,[x,z])})).sort((a,b)=>a.distance-b.distance)
 const more=[]
 for(const group of groups(others)){
  const hitArea=group.reduce((a,t)=>a+bar.faces.reduce((v,f)=>v+intersect(t.p,f.p),0),0)
  const s0=shape(group),longSide=Math.abs(dot(s0.axis,s)),forward=depth(s0.center),lateral=side(s0.center)-side(bar.center)
  const spanOverlap=Math.min(s0.long*longSide*.5+lateral,bar.long/2)-Math.max(-s0.long*longSide*.5+lateral,-bar.long/2)
  const extra=s0.long>1.6&&s0.short>=.273&&s0.short<.65&&longSide>.79&&Math.abs(forward)<7.5&&spanOverlap>1.15&&s0.fill>.95&&s0.fill<1.05
  if(hitArea>.0005||extra)more.push({...brief(s0),hitArea,extra,forward,lateral,longSide,spanOverlap})
 }
 controls.push({...ref,paint:brief(bar),nearWalks,other:more,totalOverlap:more.reduce((s,t)=>s+t.hitArea,0)})
}
const report={sha256:{rules:sha(rules),paint:sha(paint)},yieldExcluded:bars.filter(b=>b[5]===2).length,unresolved,controls}
const points=new Map(survey.points.map(([i,x,z,t])=>[i,{xy:[x,z],t}]))
const station=(p,[x,z])=>p.findIndex((a,j)=>j%2===0&&a===x&&p[j+1]===z)
const signals=controls.filter(a=>a.kind===3)
const chains=[]
// Require two controls of the same cluster and phase on the same
// directed approach. A's signal node lies on the way behind B's node.
// This excludes opposite carriageways and parallel, disconnected lanes.
for(const a of signals)for(const b of signals){
 if(a.node===b.node||a.cluster!==b.cluster||a.phase!==b.phase||dot(a.dir,b.dir)<.85)continue
 const p=roads[b.road][2],x=station(p,points.get(a.node).xy),z=station(p,points.get(b.node).xy)
 if(x<0||z<0||x===z)continue
 const at=z-2*Math.sign(z-x),v=p.slice(at,at+2),towards=unit(sub(p.slice(z,z+2),v))
 if(dot(towards,b.dir)<.999||dot(sub(b.base,a.base),a.dir)<=0||dist(a.base,b.base)>35)continue
 chains.push({group:a.cluster,phase:a.phase,entry:a.i,inner:b.i,entryNode:a.node,innerNode:b.node,road:b.road,metres:dist(a.base,b.base)})
}
const mirrors=[],contacts=[],extra=[],rejected=[]
const stopped=controls.filter(c=>c.kind===1)
for(const a of stopped)for(const b of stopped){
 if(a.i>=b.i||a.node!==b.node||a.road!==b.road||a.node<0||dot(a.dir,b.dir)>-.85)continue
 const {xy,t}=points.get(a.node)
 if(t.direction||t.stop==='all'||dist(a.base,xy)>.01&&dist(b.base,xy)>.01)continue
 const p=roads[a.road][2],j=station(p,xy)
 if(j<=0||j>=p.length-2)continue
 mirrors.push({road:a.road,node:a.node,at:xy,indices:[a.i,b.i]})
}
for(const a of controls)for(const t of a.other){
 const record={i:a.i,road:a.road,node:a.node,center:t.center,hitArea:t.hitArea,metres:t.forward,long:t.long,short:t.short}
 const rung=Math.abs(t.long-2.5)<.008&&[.47,.32].some(w=>Math.abs(t.short-w)<.007)&&t.fill>.97&&t.fill<1.02
 const other=controls.find(c=>c.i!==a.i&&c.paint.faces.includes(t.faces[0]))
 if(t.hitArea>.0005&&(rung||other)&&(!other||other.i>a.i))
   contacts.push({...record,kind:rung?'rung':'bar',other:other?.i})
 if(!t.extra)continue
 if(rung){rejected.push({...record,reason:'crosswalk rib dimensions'});continue}
 if(a.road===2005&&a.node===61791367&&dist(t.center,[-2686.97,3396.406])<.015&&Math.abs(t.short-.31)<.005){
   rejected.push({...record,reason:'Hampshire Mall hatched buffer chevron'});continue
 }
 if(!other)extra.push(record)
}
const summary={sha256:report.sha256,bars:controls.length,unresolved:unresolved.length,yieldExcluded:report.yieldExcluded,mirrors,chains,contacts,extra,rejected}
report.summary=summary
const dump=x=>JSON.stringify(x,(k,v)=>typeof v==='number'?+v.toFixed(5):v,1)
if(process.argv.includes('--junction')){
 for(const [id,road] of [[6300399611,473],[6300399612,963]]){
  const incoming=controls.filter(x=>x.node===id)
  assert.equal(incoming.length,1,'Each Whitney arm must have a single stop at Main')
  const [q]=incoming
  assert(q.road===road&&q.kind===1&&q.junction&&q.triggerError<.002,'Whitney geometry and driver must agree')
  assert(q.totalOverlap<.0005&&!extra.some(t=>t.node===id),'Whitney stop paint overlaps another marking')
 }
 assert.equal(unresolved.length,0,'Unmatched bars')
}
if(process.argv.includes('--whitney')){
 for(const id of [6300399603,6300399604]){
  const incoming=controls.filter(x=>x.node===id)
  assert.equal(incoming.length,1,'Each Harvard approach must be unique')
  const [q]=incoming
  assert(q.road===553&&q.kind===1&&q.measured&&q.triggerError<.002,'Harvard geometry and driver must agree')
  assert(q.totalOverlap<.0005&&!extra.some(t=>t.road===553),'Harvard stop paint overlaps another marking')
 }
 assert.equal(unresolved.length,0,'Unmatched bars')
}
if(process.argv.includes('--strong')){
 const wild=controls.filter(x=>x.road===809&&x.node===-16)
 assert.equal(wild.length,1,'Missing school exit trigger')
 assert(wild[0].measured&&wild[0].triggerError<.003,'School exit does not match the measured oblique stripe')
 assert(wild[0].totalOverlap<.0005&&!extra.some(x=>x.road===809),'Duplicate or overlapping Strong bar')
 assert.equal(unresolved.length,0,'Unmatched bars')
 assert.equal(extra.length,0,'New independent transverse stripe needs review')
 for(const c of contacts)assert([[2593,61790228,.036],[5115,68903192,.0085],[4677,8860453930,.326]].some(([r,n,m])=>c.road===r&&c.node===n&&c.hitArea<=m),'New overlap '+dump(c))
}
console.log(dump(process.argv.includes('--summary')?summary:report))
