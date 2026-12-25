// Read the actual Unity asset inputs. No generator modules, network or editor.
// Coordinates are metres east, up and south. The owner of each triangle is
// its streaming packet. A packet can include street details beyond a lot.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,openSync,closeSync,readSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {inflateSync} from 'node:zlib'

const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const json=file=>JSON.parse(readFileSync(file,'utf8'))
const ordered=a=>a.slice().sort((x,y)=>JSON.stringify(x).localeCompare(JSON.stringify(y),'en'))
const island='island',ground='StreamingAssets/Amherst'
const slots=rows=>rows.map(t=>Array.from({length:3},(_,i)=>Array.from({length:6},(_,k)=>t.readFloatLE(24*i+4*k))))
function decode(keys){return slots(keys.map(t=>Buffer.from(t,'latin1')))}
function nearest(x,z,sites){
 let d=Infinity,which
 for(let i=0;i<sites.length;i++){
   const [a,b]=sites[i],dist=(x-a)**2+(z-b)**2
   if(dist<d){which=i;d=dist}
 }
 return [which,d]
}
function world(root,records){
 const dir=join(root,ground),index=json(join(dir,'index.bin'))
 const fd=openSync(join(dir,'world.bin'),'r')
 const sites=records.map(s=>s.xz),rows=records.map(()=>({colliders:[],placements:[]}))
 // Inspect neighbouring tiles too. A duplicate in the wrong tile must fail.
 try{
  for(let x=3;x<=6;x++)for(let z=-9;z<=-7;z++){
    const tile=x+','+z,entry=index[tile]
    if(!entry)continue
    const [offset,size]=entry,b=Buffer.alloc(size)
    assert.equal(readSync(fd,b,0,size,offset),size,'short world tile '+tile)
    const body=inflateSync(b),n=body.readUInt32LE()
    assert(n>0&&n<=body.length-4)
    const [instances,boxes]=JSON.parse(body.toString('utf8',4,n+4))
    for(const p of instances){
       if(p[0]<24||p[0]>39)continue
       const [i,d]=nearest(p[1],p[3],sites)
       if(d<14**2)rows[i].placements.push({tile,entry:p})
    }
    for(const b of boxes){
       const [i,d]=nearest(b[0],b[1],sites)
       if(d<14**2)rows[i].colliders.push({tile,box:b})
    }
  }
 }finally{closeSync(fd)}
 const byID={}
 for(const [i,r] of records.entries()){
    const {placements,colliders}=rows[i]
    assert.equal(placements.length,1,'placement count for '+r.id)
    const [{tile,entry}]=placements
    assert.deepEqual([entry[1],entry[3]],r.xz,'world anchor for '+r.id)
    assert.equal(tile,r.xz.map(v=>Math.floor(v/144)).join(),r.id+' tile')
    assert(entry.length===8&&entry.every(Number.isFinite))
    assert.equal(colliders.length,r.boxes,'collider count for '+r.id)
    assert(colliders.every(c=>c.tile===tile&&c.box[2]>0&&c.box[3]>0))
    byID[r.id]={tile,model:entry[0],position:entry.slice(1,4),yaw:entry[4],scale:entry.slice(5),colliders:ordered(colliders.map(c=>c.box))}
 }
 return byID
}
function load(root,records){
 const get=n=>readFileSync(join(root,'Resources',n))
 const bytes=get('Cherry.bytes'),index=get('LoopPackets.bytes')
 const n=bytes.readUInt32LE(),header=4+8*n,faces=(bytes.length-header)/72
 assert.equal(n,9);assert.equal(records.length,n);assert(Number.isInteger(faces)&&faces>0)
 const sites=Array.from({length:n},(_,i)=>[bytes.readFloatLE(4+8*i),bytes.readFloatLE(8+8*i)])
 const ids=sites.map(p=>{
    const found=records.filter(r=>r.xz.every((v,k)=>Math.fround(v)===p[k]))
    assert.equal(found.length,1,'unidentified packet '+p)
    return found[0].id
 })
 assert.equal(new Set(ids).size,n);ids.push(island);sites.push([681.45,-1073.5])
 const seen=new Uint8Array(faces),groups={}
 let cursor=0
 function word(){const v=index.readUInt32LE(cursor);cursor+=4;return v}
 assert.equal(word(),0x3148434c);assert.equal(word(),faces);assert.equal(word(),sites.length)
 for(let i=0;i<sites.length;i++){
    const list=[],n=word()
    assert(n>0&&cursor+n*8<=index.length)
    for(let j=0;j<n;j++){
       const a=word(),count=word()
       assert(count>0&&a+count<=faces)
       for(let f=a;f<a+count;f++){
          assert.equal(seen[f]++,0,'duplicate face '+f)
          let x=0,z=0
          for(let k=0;k<3;k++){
            const p=header+36*f+12*k
            const u=bytes.readFloatLE(p),v=bytes.readFloatLE(p+8)
            x+=u;z+=v
            assert((u-sites[i][0])**2+(v-sites[i][1])**2<44*44,'outlier '+f)
            const c=p+36*faces
            assert(Number.isFinite(bytes.readFloatLE(p+4))&&Number.isFinite(bytes.readFloatLE(c))&&
                Number.isFinite(bytes.readFloatLE(c+4))&&Number.isFinite(bytes.readFloatLE(c+8)))
          }
          assert.equal(nearest(x/3,z/3,sites)[0],i,'owner mismatch '+f)
       }
       list.push([a,count])
    }
    groups[ids[i]]={index:i,runs:list}
 }
 assert.equal(cursor,index.length);assert(seen.every(v=>v===1),'missing packet faces')
 const coords=bytes.toString('latin1',header,header+36*faces),attrs=bytes.toString('latin1',header+36*faces)
 // Each 24-byte corner pairs the exact float32 position with its shader
 // triple. Canonical cyclic order preserves winding and vertex multiplicity.
 function keys(id){
    const result=[]
    function vertex(offset){return coords.slice(offset,offset+12)+attrs.slice(offset,offset+12)}
    for(const [begin,count] of groups[id].runs)for(let j=begin;j<begin+count;j++){
       const p=j*36,a=vertex(p),b=vertex(p+12),c=vertex(p+24)
       const x=a+b+c,y=b+c+a,z=c+a+b
       result.push(x<y?(x<z?x:z):(y<z?y:z))
    }
    return result.sort()
 }
 const lots=JSON.parse(get('LoopPlants.json')).lots
 const plant=sha(get('LoopPlants.json')),yard=sha(get('YardSurface.bytes'))
 const properties=world(root,records)
 for(const {id,deck} of records){
    const subset={floors:lots.floors.filter(a=>a.at(-1)===deck),rails:lots.rails.filter(a=>a.at(-1)===deck),
       stairs:lots.stairs.filter(a=>a.id===deck)}
    properties[id].deckShapes=Object.fromEntries(Object.entries(subset).map(([k,v])=>[k,v.length]))
    properties[id].deckSHA256=sha(JSON.stringify(subset))
 }
 return {properties,resources:{plant,yard},keys,groups,faces,
    files:{Cherry:sha(bytes),LoopPackets:sha(index)}}
}
function signature(keys){
 const verts=[]
 for(const k of keys)verts.push(k.slice(0,24),k.slice(24,48),k.slice(48))
 const hash=rows=>sha(Buffer.from(rows.join(''),'latin1'))
 return {faces:keys.length,corners:verts.length,triangles:hash(keys),vertices:hash(verts.sort())}
}
function diff(old,now){
 let i=0,j=0
 const common=[],removed=[],added=[]
 while(i<old.length||j<now.length){
   if(old[i]===now[j]){common.push(old[i]);i++;j++}
   else if(j===now.length||i<old.length&&old[i]<now[j])removed.push(old[i++])
   else added.push(now[j++])
 }
 return {common,removed,added}
}
const colors={iron:[0.03310477,0.03954624,0.0409152],fascia:[0.73046076,0.70837575,0.63075715],pipe:[0.4677838,0.4452012,0.37626213]}
const equal=(a,b,t)=>a.every((v,i)=>Math.abs(v-b[i])<t)
function drainage(keys,n){
 const counts={iron:0,fascia:0,pipe:0}
 for(const tri of decode(keys)){
   const material=Object.keys(colors).find(k=>tri.every(p=>equal(p.slice(3),colors[k],1e-7)))
   assert(material,'unexpected 4592 material')
   counts[material]++
   for(const [x,y,z] of tri){
     assert(x>679&&x<702&&z> -1141&&z< -1125&&y> -20.5&&y< -13)
     if(material!=='pipe')assert(y> -13.4&&y< -13.15)
   }
 }
 assert.deepEqual(counts,n?{iron:20,fascia:20,pipe:160}:{iron:8,fascia:8,pipe:80})
 return counts
}
const cuts=[[645,-1050,-50],[645,-1047,-274],[648,-1044,-276],[651,-1041,-300],[654,-1038,-246]]
function vertical(x,z){
 const a=3*Math.floor(x/3),b=3*Math.floor(z/3),u=(x-a)/3,v=(z-b)/3
 const d=(p,q)=>cuts.find(([i,j])=>p===i&&q===j)?.[2]??0
 return u+v<=1?d(a,b)*(1-u-v)+d(a+3,b)*u+d(a,b+3)*v:
    d(a+3,b+3)*(u+v-1)+d(a+3,b)*(1-v)+d(a,b+3)*(1-u)
}
function leaves(before,after){
 assert.equal(before.length,12);assert.equal(after.length,12)
 const points=keys=>decode(keys).map(tri=>tri.sort((a,b)=>a[0]-b[0]))
 const strip=t=>JSON.stringify(t.map(([x,,z,...c])=>[x,z,...c]))
 const faces=points(after),pairs=new Map()
 for(const old of points(before)){
   const k=faces.findIndex(t=>strip(t)===strip(old))
   assert(k>=0,'leaf changed in plan or color')
   const [fresh]=faces.splice(k,1),delta=old.map((p,j)=>(fresh[j][1]-p[1])*1000)
   assert.equal(faces.filter(t=>strip(t)===strip(old)).length,0)
   const center=old
   assert(Math.max(...delta)-Math.min(...delta)<.003)
   // Two triangles share the long diagonal. Recover the leaf origin
   // from its two opposite corners and independently check the grade.
   for(let j=0;j<3;j++){
      const a=center[j],b=center[(j+1)%3],key=JSON.stringify([a,b].sort((p,q)=>p[0]-q[0]))
      if(!pairs.has(key))pairs.set(key,[])
      pairs.get(key).push(delta[0])
   }
 }
 const changes=[]
 for(const [edge,ys] of pairs)if(ys.length===2){
    const [a,b]=JSON.parse(edge),x=(a[0]+b[0])*.5,z=(a[2]+b[2])*.5
    const expected=vertical(x,z)
    assert(ys.every(v=>Math.abs(v-expected)<.02),'leaf height mismatch at '+[x,z])
    assert(x>653&&x<657&&z> -1042&&z< -1038,[x,z,ys].join())
    changes.push([x,z,ys[0]].map(v=>+v.toFixed(4)))
 }
 assert.equal(changes.length,6)
 return changes
}
function audit(id,removed,added){
 if(id==='117128_906011')return {before:drainage(removed,0),after:drainage(added,1)}
 if(id==='117100_905895')return {leaves:leaves(removed,added)}
 if(id==='117054_905929'||id===island){
    assert.deepEqual([removed.length,added.length],id===island?[37,0]:[35,688])
    for(const tri of decode([...removed,...added]))for(const [x,y,z,m,u,v] of tri){
       assert(m===-14&&u>=0&&u<=1&&v>=0&&v<=1&&x>635.5&&x<645.1&&z> -1091&&z< -1072&&y> -15.1&&y< -14.3)
    }
    return {curb:[removed.length,added.length]}
 }
 assert.equal(removed.length+added.length,0,'unexpected property change '+id)
 return {}
}
export function compare(records,after,before){
 const a=load(after,records),b=before&&load(before,records)
 if(b){
    assert.deepEqual(a.properties,b.properties,'placement, colliders or deck changed')
    assert.deepEqual(a.resources,b.resources,'lot objects or landscaping changed')
 }
 const result={resources:a.resources,properties:a.properties,packets:{}}
 for(const {id} of [...records,{id:island}]){
    const now=a.keys(id),packet={index:a.groups[id].index,packed:signature(now)}
    if(b){
      const old=b.keys(id),{common,removed,added}=diff(old,now)
      packet.baseline=signature(old)
      packet.intact=signature(common)
      packet.removed=signature(removed)
      packet.added=signature(added)
      packet.detail=audit(id,removed,added)
    }
    result.packets[id]=packet
 }
 return {result,files:{current:a.files,baseline:b?.files}}
}
function main(){
 const args=process.argv.slice(2),options={}
 while(args.length){
   const arg=args.shift()
   assert(['--after','--before','--report'].includes(arg)&&args.length>0&&!(arg in options),'bad option '+arg)
   options[arg]=args.shift()
 }
 const gold=json(new URL('property-signatures.json',import.meta.url))
 // Eastbank replaced both 4571 wing boxes with the surveyed footprint
 // and two front rails (field/east/pack.mjs). Keep the dated reference
 // intact for --before and the Homeward and Hearth comparisons.
 const east='117144_905893'
 if(!options['--before']){
    const yaw=2.967129565121529
    const solids=ordered([
      [706.5440394320095,-1015.9284927679344,21.3890545,9.1886755,yaw,[
        717.8713816,-1013.2619066,708.2003037,-1011.5573311,704.0892989,-1010.832708,
        704.0185383,-1011.2342454,696.7406772,-1009.9514602,695.3212196,-1018.0020615,
        702.5528696,-1019.2767014,702.448339,-1019.8696749,716.2765581,-1022.3070222
      ]],
      [709.6162928833223,-1021.6637296306229,.138,1.01,yaw,[]],
      [708.4542054277168,-1021.4589059368657,.138,1.01,yaw,[]]
    ])
    gold.records.find(r=>r.id===east).boxes=solids.length
    gold.result.properties[east].colliders=solids
 }
 const {result,files}=compare(gold.records,options['--after']||'Unity/Assets',options['--before'])
 const expected=gold.result
 assert.deepEqual(result.properties[east].colliders,expected.properties[east].colliders,east+' colliders')
 if(!options['--before'])for(const k of Object.keys(expected.packets)){
    const {index,packed}=expected.packets[k]
    expected.packets[k]={index,packed}
 }
 assert.deepEqual(result.resources,expected.resources,'shared yard resources')
 for(const id of Object.keys(expected.packets)){
    assert.deepEqual(result.properties[id],expected.properties[id],id+' placement and colliders')
    assert.deepEqual(result.packets[id],expected.packets[id],id+' geometry and appearance')
 }
 let total=0,boxes=0
 for(const {id,address,structure} of gold.records){
   const p=result.packets[id],prop=result.properties[id]
   total+=p.packed.faces;boxes+=prop.colliders.length
   console.log(address,structure,id,'packet',p.index,'faces',p.packed.faces,'boxes',prop.colliders.length)
 }
 console.log('Loop houses',gold.records.length,'property packet faces',total,'island',result.packets.island.packed.faces,'building colliders',boxes)
 if(options['--report'])writeFileSync(options['--report'],JSON.stringify({files,records:gold.records,...result},null,2)+'\n')
}
if(resolve(process.argv[1])===fileURLToPath(import.meta.url))main()
