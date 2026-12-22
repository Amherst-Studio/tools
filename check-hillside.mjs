import {rearSolids} from './field/ridge/rear.mjs'
import gables from '../src/gable-roofs.json' with {type:'json'}
import village from '../src/village-plan.json' with {type:'json'}
import district from '../src/cushman-roofs.json' with {type:'json'}
import north from '../src/north-roofs.json' with {type:'json'}
// Read the actual compressed scene plus its exact distant silhouette. Check
// geometry independently from wall, roof and driveway generation.
import {readFileSync as read} from 'node:fs'
import {inflateSync} from 'node:zlib'
import assert from 'node:assert/strict'
import homes from '../src/neighborhood-roofs.json' with {type:'json'}
import {height} from './graded-height.mjs'
import map from './map-native.mjs'
import {geography,project} from '../src/geo.js'
import {lineWidth} from './widths.mjs'
const geo=geography(map)
const path='Unity/Assets/StreamingAssets/Amherst/'
const world=read(path+'world.bin'),data=JSON.parse(read(path+'index.bin'))
const far=read('Unity/Assets/Resources/Roofscape.bytes')
let at=4,number=far.readUInt32LE(),sections=0
assert.equal(homes.homes.length,66)
assert.equal(north.homes.length,36)
assert.equal(gables.homes.length,134)
assert.equal(district.homes.length,715)
assert.equal(district.homes.reduce((n,h)=>n+h.parts.length,0),1941)
const all=homes.homes.concat(north.homes,gables.homes,district.homes,village.homes)
assert.equal(number,all.length)
const streets=new Set(),ids=new Set(),keys=new Map()
for(let i=0;i<number;i++){
 let x=far.readFloatLE(at),z=far.readFloatLE(at+4)
 const h=all.find(v=>Math.hypot(v.x-x,v.z-z)<.002)
 assert(h&&!ids.has(h.record))
 assert(!/GOOGLE/i.test(h.imagery))
 ids.add(h.record);streets.add(h.road)
 const key=[Math.floor(x/144),Math.floor(z/144)].join()
 if(!keys.has(key))keys.set(key,[])
 keys.get(key).push(h)
 at+=8
}
assert.equal(new Set(all.filter(h=>h.village===undefined).map(h=>h.road)).size,101)
assert.equal(village.homes.length,12)
let roof=0,drive=0,wall=0,over=0,worst=0,errors=[],maxLift=0
// The five retired street-aligned boxes at 116928_906223 survive only in
// the frozen Hearth test. The lower floor is now one concave boundary.
const ridge=read('Unity/Assets/Resources/RidgeRoof.bytes')
assert.deepEqual([0,4,8,12].map(i=>ridge.readInt32LE(i)),[0,3,-10,ridge.length-16])
assert.equal((ridge.length-16)%72,0)
const ridgeFaces=new Set()
for(let i=16;i<16+(ridge.length-16)/2;i+=36)ridgeFaces.add(ridge.subarray(i,i+36).toString('hex'))
let custom=0,roofMatches=0
const seen=new Set()
while(at<far.length){
 const key=[far.readInt32LE(at),far.readInt32LE(at+4)].join()
 assert(keys.has(key)&&!seen.has(key));seen.add(key)
 const n=far.readUInt32LE(at+8)
 at+=12
 const [start,size]=data[key],mesh=inflateSync(world.subarray(start,start+size))
 const end=mesh.readUInt32LE()+4
 const [items,boxes]=JSON.parse(mesh.subarray(4,end))
 for(let {x,z,parts,yaw,annex,record,townStructure,floor4623}of keys.get(key)){
   assert(!items.some(([id,x1,,z1])=>id>=24&&x===x1&&z===z1))
   const c=Math.cos(yaw),s=Math.sin(yaw)
   if(record==='116928_906223'){
     assert.equal(key,'3,-10')
     assert.equal(townStructure,4623)
     assert.equal(floor4623.length,30)
     const hits=boxes.filter(([a,b,w,d,t,p])=>Math.hypot(a-486.006384,b+1344.317181)<.001&&p.length===60)
     assert.equal(hits.length,1)
     const rails=rearSolids(),first=boxes.indexOf(hits[0])+1
     assert(rails.length>=7,'lost rear rail sections')
     // Compare using the native JSON representation (including −0 to 0).
     assert.deepEqual(boxes.slice(first,first+rails.length),JSON.parse(JSON.stringify(rails)),'deck and stair contacts')
     const [cx,cz,w,d,t,ring]=hits[0]
     assert.equal(t,yaw)
     for(const [j,[u,v]]of floor4623.entries()){
        const px=ring[2*j],pz=ring[2*j+1]
        assert(Math.hypot(x+u*c-v*s-px,z+u*s+v*c-pz)<.00025,'4623 polygon alignment')
        assert(Math.abs((px-cx)*c+(pz-cz)*s)<=w/2&&Math.abs((pz-cz)*c-(px-cx)*s)<=d/2,'4623 oriented bounds')
     }
     custom++;sections++
     continue
   }
   if(annex){
     const [l,t,r,b]=annex.part,a=yaw+annex.angle
     const u=x+((l+r)*Math.cos(a)-(t+b)*Math.sin(a))/2
     const v=z+((l+r)*Math.sin(a)+(t+b)*Math.cos(a))/2
     assert(boxes.some(([i,j,w,d,rot])=>Math.hypot(i-u,j-v)<.001&&Math.abs(w-r+l)+Math.abs(d-b+t)+Math.abs(rot-a)<.001))
     sections++
   }
   for(let [a,b,d,e] of parts){
     let u=x+(a+d)*.5*c-(b+e)*.5*s,v=z+(b+e)*.5*c+(a+d)*.5*s
     assert(boxes.some(([i,j,w,t,rot])=>Math.hypot(i-u,j-v)<.001&&Math.abs(w-d+a)+Math.abs(t-e+b)+Math.abs(rot-yaw)<.001))
     sections++
   }
 }
 let offset=end+288*288*4,bytes=(mesh.length-offset)/2,foot=at
 for(let i=offset;i<offset+bytes;i+=36){
   const slot=mesh.readFloatLE(i+bytes)
   if(slot===-1){
     assert(mesh.subarray(i,i+36).equals(far.subarray(foot,foot+36)),'distant roof mismatch '+key)
     foot+=36
     if((mesh.readFloatLE(i+bytes+8)*4)%1<.5)roof++
     else wall++
     for(let j=0;j<36;j+=12){
       for(const k of [4,8]){
         const uv=mesh.readFloatLE(i+j+bytes+k)
         assert(uv>0&&uv<1,'atlas overrun')
       }
     }
   }else if(key==='3,-10'&&slot===-10){
     assert(ridgeFaces.has(mesh.subarray(i,i+36).toString('hex')),'4623 distant roof differs')
     roofMatches++
   }else if(slot===-2){
     drive++
     for(const j of [0,12,24]){
       const x=mesh.readFloatLE(i+j),z=mesh.readFloatLE(i+j+8),y=mesh.readFloatLE(i+j+4)
       // The new Chestnut tiles also contain independently graded drops.
       // Recognize those by their rotated paving UVs and test their full
       // 23 to 29 mm envelope. Keep the 26 mm check for house approaches.
       const chestnut=z>600&&z<950&&Math.abs(mesh.readFloatLE(i+j+bytes+8)-(-.6*x+.8*z)/5.19)<.00005
       const municipal=Math.abs(mesh.readFloatLE(i+j+bytes+4)-x/5.11)<.00008&&
           Math.abs(mesh.readFloatLE(i+j+bytes+8)-z/4.37)<.0001
       const lift=y-height(x,z)
       if(municipal)assert(Math.abs(lift-.036)<.00025,'historic drive outside grade')
       else if(chestnut)assert(lift>.0229&&lift<.0291,'Chestnut apron outside grade')
       else maxLift=Math.max(maxLift,Math.abs(lift-.026))
       const cell=geo.local(x,z)
       for(const l of cell.lines){
         if(l.t<0)continue
         const q=project(x,z,l.a,l.b),d=lineWidth(l,q)*.5-q.d
         if(d>worst){worst=d;errors.push([+x.toFixed(1),+z.toFixed(1),l.name,+d.toFixed(3)])}
         if(d>.12)over++
       }
     }
   }
 }
 assert.equal(foot,at+n/2)
 at+=n
}
console.log({homes:number,tiles:seen.size,sections,roof,wall,drive,maxLift,over,worst,errors:errors.slice(-3)})
assert.equal(seen.size,keys.size)
assert.equal(at,far.length)
// Fourteen legacy rectangles became ten fitted wings and one rotated garage.
assert.equal(custom,1)
assert.equal(roofMatches,90)
assert.equal(homes.homes.filter(h=>h.record!=='116928_906223').reduce((n,h)=>n+h.parts.length+(h.annex?1:0),0),215)
assert.equal(sections,215+custom+325+1941+village.homes.reduce((n,h)=>n+h.parts.length,0)+north.homes.reduce((n,h)=>n+h.parts.length,0))
assert(roof>=sections*4&&wall>=sections*8&&drive>5000)
assert(maxLift<.00025,'driveway terrain separation')
assert(worst<.12,'driveway crosses travel lane')
