// Standard residential kit front deck and entry cover. Check both sides
// of the tread against all nearby pavement strips, including service roads.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {inflateSync} from 'node:zlib'
import {geography,project} from '../src/geo.js'
import {lineWidth} from './widths.mjs'
import map from './map-native.mjs'
import retired from './field/whitney/entry/replaces.json' with {type:'json'}
import {homes as fittedHomes} from './field/whitney/entry/site.mjs'
import junction from './field/junction/entry/replaces.json' with {type:'json'}
import {junctionHomes} from './field/junction/entry/site.mjs'
const geo=geography(map)
const player=process.argv.includes('--player')
const root=player?'Amherst.app/Contents/Resources/Data/StreamingAssets/Amherst/':'Unity/Assets/StreamingAssets/Amherst/'
const w=fs.readFileSync(root+'world.bin'),idx=JSON.parse(fs.readFileSync(root+'index.bin'))
// Read deck/hood extrema directly from the installed compact and standard
// kits. Exclude the roof eaves beginning at y=3.02 and side windows.
const kit=fs.readFileSync(root+'kit.bin'),extents=new Map()
for(let at=0,id=0;at<kit.length;id++){
 const n=kit.readUInt32LE(at);at+=4
 if((id>=24&&id<38)||(id>=50&&id<64)){
    let u=0,v=0
    for(let i=at;i<at+n/2;i+=12){
       const z=kit.readFloatLE(i+8)
       if(z<5.72||kit.readFloatLE(i+4)>3.0)continue
       u=Math.max(u,Math.abs(kit.readFloatLE(i)))
       v=Math.max(v,z)
    }
    assert(u>1.2&&u<=(id>=50?1.256:2.306)&&v>6&&v<=(id>=50?6.024:7.571))
    extents.set(id,{u,v})
 }
 at+=n
}
assert.equal(extents.size,28)
const issues=[]
let branchHouse=false,count=0,compact=0,publicGap=Infinity
let fitted=0,entryTriangles=0,fittedGap=Infinity
// South Whitney lies outside the original district. Check just its
// two replacements without enlarging or diluting the 925-house sample.
assert.equal(junction.cell,'3,11')
assert.deepEqual(junction.sites.map(s=>s.building),[9460,9465])
const junctionEntries=[]
{
 const [offset,size,length]=idx[junction.cell],tile=inflateSync(w.subarray(offset,offset+size))
 assert.equal(tile.length,length)
 const end=4+tile.readUInt32LE(),[items,boxes]=JSON.parse(tile.subarray(4,end))
 assert.equal(items.length,21)
 assert.equal(boxes.length,23)
 const data=tile.subarray(end+288*288*4),half=data.length/2
 const homes=junctionHomes()
 assert.equal(homes.length,2)
 let start=half-homes.reduce((n,m)=>n+m.pos.length*4,0)
 assert(start>0&&start%36===0,'Missing South Whitney walk')
 for(const [index,home] of homes.entries()){
    const {building,kit:[,X,,Z]}=junction.sites[index]
    assert(!items.some(([,x,,z])=>x===X&&z===Z),'Retired porch '+building)
    assert(!boxes.some(([x,z])=>x===X&&z===Z),'Retired collider '+building)
    const bytes=a=>Buffer.from(Float32Array.from(a).buffer)
    const positions=bytes(home.pos),colors=bytes(home.col)
    assert.equal(positions.length,colors.length)
    assert(data.subarray(start,start+positions.length).equals(positions),'Missing exterior '+building)
    assert(data.subarray(half+start,half+start+colors.length).equals(colors),'Exterior materials '+building)
    let caps=0,gap=Infinity
    for(let k=start;k<start+positions.length;k+=12){
       if((k-start)%36===0&&data.readFloatLE(half+k)===-6)caps++
       const x=data.readFloatLE(k),z=data.readFloatLE(k+8)
       for(const line of geo.local(x,z).lines)if(line.t>=1){
          const q=project(x,z,line.a,line.b)
          gap=Math.min(gap,q.d-lineWidth(line,q)*.5)
       }
    }
    assert(Number.isFinite(gap)&&gap>.3,'South Whitney road clearance '+building)
    assert.equal(caps,[14,4][index],'Entry cap count '+building)
    junctionEntries.push({building,caps,gap})
    start+=positions.length
 }
 assert.equal(start,half)
}
for(const [key,[a,b]]of Object.entries(idx)){
 const [i,j]=key.split(',').map(Number)
 if(i< -12||i>8||j< -24||j>7)continue
 const tile=inflateSync(w.subarray(a,a+b))
 const [items]=JSON.parse(tile.subarray(4,4+tile.readUInt32LE()))
 if(key===retired.cell){
    const legacy=retired.sites.filter(({kit:[,x,,z]})=>items.some(r=>r[1]===x&&r[3]===z))
    if(!player)assert.equal(legacy.length,0,'obsolete Harvard Avenue porches')
    if(!legacy.length){
      const data=tile.subarray(4+tile.readUInt32LE()+288*288*4),end=data.length/2
      let cursor=0
      for(const home of fittedHomes()){
        const bytes=Buffer.from(new Float32Array(home.pos).buffer)
        const at=data.indexOf(bytes,cursor)
        assert(at>=cursor&&at+bytes.length<=end,'surveyed Harvard Avenue exterior missing')
        cursor=at+bytes.length
        fitted++
        for(let i=0;i<home.pos.length;i+=3){
          const x=data.readFloatLE(at+i*4),z=data.readFloatLE(at+i*4+8)
          if(i%9===0&&data.readFloatLE(end+at+i*4)===-6)entryTriangles++
          for(const line of geo.local(x,z).lines)if(line.t>=1){
            const q=project(x,z,line.a,line.b)
            fittedGap=Math.min(fittedGap,q.d-lineWidth(line,q)*.5)
          }
        }
      }
      assert.equal(fitted,2)
      assert.equal(entryTriangles,36)
      assert(fittedGap>.3,'surveyed entry too close to a public road')
    }else assert.equal(legacy.length,3)
 }
 for(const [id,x,,z,yaw,sx,,sz]of items)if((id>=24&&id<38)||(id>=50&&id<64)){
    if(x===-1319.1&&z===-2320.7)branchHouse=true
    const small=id>=50
    if(small)compact++
    count++
    const c=Math.cos(yaw),s=Math.sin(yaw)
    let gap=99,street,kind,min=99
    const lines=geo.local(x,z).lines
    for(let sample=-10;sample<=10;sample++){
      const u=sample*extents.get(id).u/10
      for(const v of [5.5,(5.5+extents.get(id).v)*.5,extents.get(id).v]){
        const X=x+u*c*sx-v*s*sz,Z=z+u*s*sx+v*c*sz
        for(const l of lines)if(l.t>=0){
          const q=project(X,Z,l.a,l.b)
          const dist=q.d-lineWidth(l,q)/2
          if(l.t>=1)publicGap=Math.min(publicGap,dist)
          if(v===5.5)min=Math.min(min,dist)
          if(dist<gap){gap=dist;street=l.name;kind=l.t}
        }
      }
    }
    if(gap<.3)issues.push({id,x,z,gap:+gap.toFixed(2),base:+min.toFixed(2),street,kind})
 }
}
issues.sort((a,b)=>a.gap-b.gap)
const report={count,compact,publicGap,issues,fitted,entryTriangles,fittedGap,junctionEntries}
fs.mkdirSync('output/entries-study',{recursive:true})
fs.writeFileSync('output/entries-study/porches-'+(player?'player':'bake')+'.json',JSON.stringify(report,null,2)+'\n')
console.log('Standard houses',count,'compact entries',compact,'near street',issues.length,'projecting into street',issues.filter(h=>h.kind>=1&&h.gap<0).length)
for(const obj of issues.slice(0,14))console.log(Object.values(obj).join(' '))
// The library and the 75 East Pleasant kiosk are no longer stock houses.
if(!player)assert(!branchHouse)
assert.equal(count+(fitted?retired.sites.length:0),branchHouse?926:925)
if(!player)assert.equal(fitted,2)
assert.equal(compact,11)
assert.equal(issues.length,0,'New close porch in the surveyed district')
assert(publicGap>0,'Residential porch overlaps a public lane')
console.log('Surveyed South Whitney entries',junctionEntries)
