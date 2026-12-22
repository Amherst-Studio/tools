// QA over the real native pack. Report consistency with both source
// sets separately. Neither is an independent field survey.
import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {strict as assert} from 'node:assert'
import {line,round,stats,angle,profile} from './road-samples.mjs'
import raw from '../src/map.json' with {type:'json'}
import fit from '../src/pine-registration.json' with {type:'json'}
import rules from '../Unity/Assets/Resources/RoadRules.json' with {type:'json'}
import {inside} from '../src/geo.js'
import {height} from './graded-height.mjs'
import {terrain} from './terrain.mjs'
import {pinePoles,pineRamps} from './pine-fronts.mjs'
const root=process.argv.includes('--player')?'Amherst.app/Contents/Resources/Data/':'Unity/Assets/'
const file=name=>read(root+'StreamingAssets/Amherst/'+name+'.bin')
const {roads}=JSON.parse(file('routes')),index=JSON.parse(file('index')),world=file('world'),paint=file('paint')
if(root!=='Unity/Assets/')assert(file('grading').equals(read('Unity/Assets/StreamingAssets/Amherst/grading.bin')))
const original=raw.roads.filter(q=>q[1]>=0),out='output/pine-study/'
mkdirSync(out,{recursive:true})
const kink=r=>round(Math.max(...r.parts.slice(1).map(({u,v},i)=>angle([u,v],[r.parts[i].u,r.parts[i].v]))))
const surveyed=[],lines=new Map(),details=[]
function summary(rows){
 return {count:rows.length,before:stats(rows.map(p=>p.before)),after:stats(rows.map(p=>p.after))}
}
for(const {id,train,check} of fit){
 const old=line(original[id][2]),now=line(roads[id][2])
 lines.set(id,now)
 const row=check.map(([s,x,z,kind])=>({s,x,z,id,kind,before:old.locate(x,z).d,after:now.locate(x,z).d}))
 surveyed.push(...row)
 const grade={terrain:profile(now,terrain),baked:profile(now,height)}
 const entry={id,name:roads[id][0],metres:round(now.s),train,check:summary(row),turn:[kink(old),kink(now)],grade}
 console.log(id,entry.metres,entry.check.before.median,entry.check.after.median,entry.check.after.max,entry.turn,grade.terrain.p95,grade.baked.p95,grade.baked.max)
 details.push(entry)
}
const paintCheck=summary(surveyed.filter(p=>p.kind!==2)),historic=summary(surveyed.filter(p=>p.kind===2))
console.log({paintCheck,historic})
assert.equal(paintCheck.count,280)
assert.equal(historic.count,204)
// At northern State the newer photographed approach supersedes the
// 2009 edge midline. Report all old-source residuals but evaluate the
// unpainted segments separately from that painted return.
const unpainted=summary(surveyed.filter(p=>p.kind===2&&!(p.id===2755&&p.s>=204)))
assert(paintCheck.after.p95<.35&&unpainted.after.p95<.46)
assert(historic.after.max<1.16&&historic.after.p95<historic.before.p95/4)
for(const e of details){
 assert(e.check.after.median<e.check.before.median)
 assert(e.turn[1]<(e.id===651?8.5:e.id===4854?6.5:e.id===2755?5.9:5.1),'bend '+e.id)
 assert(e.grade.baked.p95<e.grade.terrain.p95&&e.grade.baked.max<1.3,'grade '+e.id)
}
const walk=new Map(),drive=new Map(),white=new Map(),yellow=new Map(),poles=[]
const cell=(x,z)=>Math.floor(x/8)+','+Math.floor(z/8)
function tri(m,t){
 const [x,z,u,v,a,b]=t
 for(let i=Math.floor(Math.min(x,u,a)/8);i<=Math.floor(Math.max(x,u,a)/8);i++)
 for(let j=Math.floor(Math.min(z,v,b)/8);j<=Math.floor(Math.max(z,v,b)/8);j++){
    const key=[i,j].join()
    if(!m.has(key))m.set(key,[])
    m.get(key).push(t)
 }
}
function hit(m,x,z){return m.get(cell(x,z))?.some(p=>inside(x,z,p))||false}
function range(i,j){return i>=-10&&i<=4&&j>=-23&&j<=-15}
for(const [key,[offset,n]]of Object.entries(index)){
 const [i,j]=key.split(',').map(Number)
 if(!range(i,j))continue
 const buf=inflateSync(world.subarray(offset,offset+n)),start=4+buf.readUInt32LE()
 const [,boxes]=JSON.parse(buf.subarray(4,start))
 for(const [x,z,w,d]of boxes)if(w===.338&&d===.338)poles.push([x,z])
 const mesh=buf.subarray(start+288*288*4),half=mesh.length/2
 for(let k=0;k<half;k+=36){
   const slot=mesh.readFloatLE(k+half)
   if(![-28,-2,-3,-27,-6,-17].includes(slot))continue
   const t=[]
   for(let o=k;o<k+36;o+=12)t.push(mesh.readFloatLE(o),mesh.readFloatLE(o+8))
   tri([-28,-6,-17].includes(slot)?walk:drive,t)
 }
}
for(const [i,j,off,n] of rules.index){
 if(!range(i,j))continue
 for(let k=off;k<off+n;k+=13){
    if(paint[k]>1)continue
    const q=[]
    for(let a=k+1;a<k+13;a+=4)q.push(i*144+paint.readUInt16LE(a)/400-4,j*144+paint.readUInt16LE(a+2)/400-4)
    tri(paint[k]?yellow:white,q)
 }
}
const missing=pineRamps.filter(r=>!hit(drive,r.x,r.z)).map(p=>p.fid)
const blocked=[]
for(const [fid,,x,z]of pinePoles){
 assert(poles.some(([u,v])=>Math.hypot(x-u,z-v)<.005),'missing pole '+fid)
 for(const dx of [-.17,0,.17])for(const dz of [-.17,0,.17])
    if(hit(walk,x+dx,z+dz)||hit(drive,x+dx,z+dz))blocked.push(fid)
}
const obstructed=[],bars=[]
for(const [x,z,u,v,,,,,,id]of rules.bars)if([-3,-4,-8,-9,-10].includes(id)){
 for(const t of [.55,1.27,1.99]){
    assert(hit(white,x-v*t,z+u*t),'missing stop paint '+id)
    if(hit(walk,x-v*t,z+u*t))obstructed.push(id)
 }
 bars.push(id)
}
const ladders=[[-505.08,-2331.43,-504.06,-2324.46],[-524.05,-2333.14,-514.84,-2334.39],
 [-719.19,-2305.56,-709.07,-2306.33],[498.6,-2582.4,506.6,-2575.25],[521.3,-2565.1,520.74,-2555.07]]
for(const [x,z,u,v]of ladders)for(let k=1;k<13;k++){
 const a=x+(u-x)*k/13,b=z+(v-z)*k/13
 assert(hit(white,a,b),'missing crossing at '+a+','+b)
 if(hit(walk,a,b))obstructed.push([round(a),round(b)])
}
const north=lines.get(2755)
for(let t=84;t<250;t+=2)for(const r of [-.14,.14])assert(hit(yellow,...north.at(t,r)),'north centre '+t)
const scene={entrances:pineRamps.length,missing,utilityPoles:pinePoles.length,blocked:[...new Set(blocked)],bars,obstructed,ladders:ladders.length}
assert.deepEqual([scene.missing,scene.blocked,scene.obstructed],[[],[],[]])
assert.equal(scene.entrances,83)
assert.equal(scene.utilityPoles,73)
assert.equal(scene.bars.length,5)
console.log(JSON.stringify(scene))
const report={metres:round(details.reduce((a,r)=>a+r.metres,0)),sources:'Fit residuals against spring 2025 paint and 2009 pavement observations excluded from the solve. Reviewed during calibration, not surveyed accuracy.',paintCheck,historic,unpainted,details,scene}
write(out+'pine.json',JSON.stringify(report,null,2)+'\n')
