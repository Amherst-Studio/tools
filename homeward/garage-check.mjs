// Compare Pavement to the isolated garage stage before the main roof revision.
// Read the original Pavement signatures without changing the release tests.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import {join} from 'node:path'
import {parseArgs,isDeepStrictEqual as equal} from 'node:util'
import {compare} from '../../scripts/pavement/property-check.mjs'

const options=Object.fromEntries(['before','after','proposed','report','details'].map(k=>[k,{type:'string'}]))
const {values:args}=parseArgs({options})
assert(!(args.after&&args.proposed),'Choose either packed --after or resources-only --proposed')
const before=args.before||'.source-versions/pavement-release-01/Unity/Assets',after=args.after||'.source-versions/homeward-garage-01/Unity/Assets'
const previous=join(before,'Resources'),current=args.proposed?join(args.proposed,'resources'):join(after,'Resources')
const hash=q=>createHash('sha256').update(q).digest('hex')
const json=p=>JSON.parse(read(p))
const gold=json('scripts/pavement/property-signatures.json'),{records}=gold
const focus='117100_905895',id='175 Cherry Lane',site=gold.result.properties[focus],packet=gold.result.packets[focus].index
const [x0,h0,z0]=site.position,c=Math.cos(site.yaw),s=Math.sin(site.yaw)
const uv=(x,z)=>[(x-x0)*c+(z-z0)*s,(z-z0)*c-(x-x0)*s]
const failures=[]
function check(ok,reason){if(!ok)failures.push(reason)}
const old=compare(records,before).result
assert.deepEqual(old.resources,gold.result.resources,'incorrect baseline resources')
assert.deepEqual(old.properties,gold.result.properties,'incorrect baseline properties')
for(const [k,v] of Object.entries(old.packets)){
 const {packed,index}=gold.result.packets[k]
 assert.deepEqual(v,{packed,index},'incorrect baseline packet '+k)
}
const ids=Object.keys(old.packets).sort((a,b)=>old.packets[a].index-old.packets[b].index)
const readResources=dir=>Object.fromEntries(['Cherry.bytes','LoopPackets.bytes','YardSurface.bytes','LoopPlants.json'].map(f=>[f,read(join(dir,f))]))
const left=readResources(previous),right=readResources(current)
check(left['LoopPlants.json'].equals(right['LoopPlants.json']),'LoopPlants changed, including potential deck, rail, wall or planting edits')
const full=args.proposed?null:compare(records,after).result
const expected=structuredClone(old.properties)
const garage=[669.044,-1010.428,9.43,7.42,-2.851,[]]
const connector=[667.806,-1016.899,2.29,4.27,-2.851,[]]
const replace=new Map([[668.56,garage],[667.935,connector]])
expected[focus].colliders=site.colliders.map(row=>replace.get(row[0])??row)
const sortRows=rows=>rows.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1])
const mm=box=>box.map(x=>typeof x==='number'?Number(x.toFixed(3)):x)
const boxes=full?full.properties[focus].colliders:json(join(args.proposed,'plan.json')).home.boxes.map(mm)
const difference=(first,second)=>first.filter(r=>!second.some(q=>equal(r,q)))
const colliders={removed:difference(site.colliders,boxes),added:difference(boxes,site.colliders)}
check(equal(sortRows(boxes),sortRows(expected[focus].colliders)),'unexpected 175 garage or connector collider')
if(full){
 for(const record of records){
  const a=full.properties[record.id],b=expected[record.id]
  check(equal({...a,colliders:sortRows(a.colliders)},{...b,colliders:sortRows(b.colliders)}),record.address+' transform, collider or deck mismatch')
 }
 for(const k of ids)if(k!==focus)check(equal(old.packets[k],full.packets[k]),'changed packet '+k)
}
// Recreate canonical face identity used by Pavement. Keep the original face
// number as well, so a duplicate, reversed triangle or single UV edit has a
// useful location even after the new geometry shifts later packet offsets.
function unpack(data){
 const mesh=data['Cherry.bytes'],runs=data['LoopPackets.bytes'],n=mesh.readUInt32LE(),header=4+8*n
 const count=(mesh.length-header)/72,col=header+count*36
 assert.equal(n,9);assert(Number.isInteger(count)&&count>0)
 assert(left['Cherry.bytes'].subarray(0,header).equals(mesh.subarray(0,header)),'packet anchors')
 let index=0
 function next(){const v=runs.readUInt32LE(index);index+=4;return v}
 assert.equal(next(),0x3148434c);assert.equal(next(),count);assert.equal(next(),ids.length)
 const seen=new Uint8Array(count),pos=mesh.toString('latin1',header,col),attrs=mesh.toString('latin1',col)
 const corner=p=>pos.slice(p,p+12)+attrs.slice(p,p+12)
 const groups=[]
 for(const k of ids){
  const byKey=new Map()
  let faces=0
  for(let left=next();left>0;left--){
    const a=next(),end=a+next()
    assert(a<end&&end<=count)
    for(let f=a;f<end;f++){
     assert.equal(seen[f]++,0,'duplicate face '+f)
     const t=f*36,a=corner(t),b=corner(t+12),c=corner(t+24)
     const q=a+b+c,r=b+c+a,s=c+a+b,key=q<r?(q<s?q:s):(r<s?r:s)
     if(!byKey.has(key))byKey.set(key,[])
     byKey.get(key).push(f)
     faces++
    }
  }
  groups.push({k,faces,byKey})
 }
 assert.equal(index,runs.length);assert(seen.every(q=>q===1))
 function face(f){
  return Array.from({length:3},(_,i)=>{
   const p=f*36+12*i
   const xyz=[0,4,8].map(d=>mesh.readFloatLE(header+p+d))
   const material=[0,4,8].map(d=>mesh.readFloatLE(col+p+d))
   const [u,v]=uv(xyz[0],xyz[2])
   return {xyz,material,local:[u,xyz[1]-h0,v],bytes:Buffer.from(corner(p),'latin1').toString('hex')}
  })
 }
 return {groups,face}
}
const a=unpack(left),b=unpack(right)
// Inclusive/exclusive face runs in the signed baseline. Run IDs are used
// only for the frozen source. Every changed destination corner is checked
// independently in the actual home frame, including roof and sill heights.
const ranges={
 removed:[[30263,32655,'wing'],[39699,39833,'roofClearance'],[42021,42289,'sideWindows'],[42713,43517,'door'],[73197,73281,'grass']],
 added:[[30263,32703,'wing'],[39747,39881,'roofClearance'],[42069,42337,'sideWindows'],[42761,43565,'door'],
 [43565,43577,'seal'],[73257,73290,'apron'],[73290,73374,'grass']]
}
const bounds={
 wing:[-13.57,-3.12,-2.18,5.72,-7.54,1.79],
 roofClearance:[-4.45,-4.13,4.07,6.86,-2.82,-1.45],
 sideWindows:[-13.36,-11.74,.39,2.31,-5.53,-.21],
 door:[-12.54,-6.39,-.47,2.35,.35,1.62],
 seal:[-12.42,-7.42,-.67,-.42,.57,.63],
 grass:[-13.28,-6.35,-.75,-.19,.76,1.62],
 apron:[-11.67,-6.31,-.59,-.30,.34,1.18]
}
function within(verts,[l,r,y,h,t,b]){
 return verts.every(({local:[u,w,v]})=>u>=l&&u<=r&&v>=t&&v<=b&&w>=y&&w<=h)
}
function category(i,side,f,verts){
 if(i!==packet)return null
 const range=ranges[side].find(([start,end])=>f>=start&&f<end)
 if(!range||!within(verts,bounds[range[2]]))return null
 if(side==='added'&&range[2]==='apron'&&!verts.every(p=>p.material[0]===-2))return null
 return range[2]
}
// Align the full signed old/new corner array for the moved window over the
// garage, both side sash assemblies and the door. Float32 world-space
// rounding can move local x and z by <0.1 mm. No UV or color may differ.
for(const [kind,offset] of [['roofClearance',[0,1.2271975,0]],['sideWindows',[-1.28,0,0]],['door',[-.91,0,-.90]],['grass',null]]){
 const [start,end]=ranges.removed.find(q=>q[2]===kind)
 const [fitted,last]=ranges.added.find(q=>q[2]===kind)
 assert.equal(end-start,last-fitted)
 for(let j=0;j<end-start;j++){
  const before=a.face(start+j),after=b.face(fitted+j)
  for(let k=0;k<3;k++){
   const x=before[k],y=after[k]
   check(x.bytes.slice(24)===y.bytes.slice(24),kind+' changed UV or color at '+[start+j,k])
   if(offset)check(offset.every((d,n)=>Math.abs(x.local[n]+d-y.local[n])<.0001),kind+' changed shape at '+[start+j,k])
  }
 }
}
const deltas=[],packets={}
for(const [i,k] of ids.entries()){
 const first=a.groups[i],last=b.groups[i],changes={}
 for(const [side,src,dst,reader] of [['removed',first,last,a],['added',last,first,b]]){
  const changed=[],classes={}
  for(const [key,rows] of src.byKey){
   const skip=dst.byKey.get(key)?.length??0
   for(let j=skip;j<rows.length;j++){
    const f=rows[j],vertices=reader.face(f),group=category(i,side,f,vertices)??'outside'
    deltas.push({record:k,side,face:f,group,vertices})
    changed.push(key);classes[group]=(classes[group]??0)+1
   }
  }
  changes[side]={faces:changed.length,triangles:hash(Buffer.from(changed.sort().join(''),'latin1')),classes}
 }
 packets[k]={index:i,before:first.faces,after:last.faces,intact:first.faces-changes.removed.faces,...changes}
}
const outside=deltas.filter(r=>r.group==='outside')
check(!outside.length,'unexpected changes outside the garage and apron: '+outside.length+' faces')
const yard=[]
const p=left['YardSurface.bytes'],q=right['YardSurface.bytes']
assert.equal(p.length,864*768*4);assert.equal(q.length,p.length)
for(let i=0;i<p.length;i+=4){
 if(p.readUInt32LE(i)===q.readUInt32LE(i))continue
 const x=552+((i/4)%864+.5)/4,z=-1176+(Math.floor(i/3456)+.5)/4
 const [u,v]=uv(x,z),old=p.subarray(i,i+4),now=q.subarray(i,i+4)
 check(u>=-12.2&&u<=-6&&v>=-.35&&v<=1.72&&old[3]===now[3],'unexpected yard texel at '+[x,z])
 yard.push({x,z,u,v,old:[...old],now:[...now]})
}
const pin=json('.source-versions/homeward-garage-01/scripts/homeward/garage-signature.json')
check(hash(q)===pin.yard,'YardSurface hash mismatch')
const packed=reader=>{
 const groups=reader.groups[packet].byKey
 const keys=Array.from(groups,([key,rows])=>rows.map(()=>key)).flat().sort()
 const verts=keys.flatMap(key=>[key.slice(0,24),key.slice(24,48),key.slice(48)]).sort()
 const digest=rows=>hash(Buffer.from(rows.join(''),'latin1'))
 return {faces:keys.length,corners:verts.length,triangles:digest(keys),vertices:digest(verts)}
}
check(equal(packed(a),pin.before)&&equal(packed(b),pin.after),'175 signature mismatch')
const summary={mode:full?'packed':'resources and proposed collider plan only',colliders,packets,
 yard:{count:yard.length,digest:hash(q)},outside:outside.length,failures}
if(args.details)write(args.details,JSON.stringify({deltas,yard})+'\n')
if(args.report)write(args.report,JSON.stringify({...summary,unexpected:outside},null,2)+'\n')
console.log(id,summary.mode,packets[focus],colliders,summary.yard,'outside',outside.length)
if(failures.length){
 console.error(failures.slice(0,15),JSON.stringify(outside.slice(0,1)))
 process.exitCode=1
}
