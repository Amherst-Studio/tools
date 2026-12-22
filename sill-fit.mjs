// Align the shared residential kit with the actual final ground triangles.
// Preserve the surveyed plan and road elevations. The interior is level.
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {Model} from '../src/models.js'
import {geography,project,clamp} from '../src/geo.js'
import {lineWidth} from './widths.mjs'
import map from './map-native.mjs'
import {height} from './graded-height.mjs'
import assert from 'node:assert/strict'
const geo=geography(map),root='Unity/Assets/StreamingAssets/Amherst/'
const index=JSON.parse(read(root+'index.bin')),world=read(root+'world.bin')
const m=new Model()
m.box(0,-.514,0,1,.959,.984,'#827d72')
m.box(0,-.022,0,1,.044,1,'#b4aa96')
const data=Buffer.from(Float32Array.from([...m.pos,...m.col]).buffer),head=Buffer.alloc(8)
head.write('SIL1');head.writeInt32LE(data.length,4)
const pack=[head,data],ids=new Set()
const extremes=[]
let below=0,after=0,buried=0,now=0,pads=0,steps=0,short=0,steep=0,nearest=Infinity,all=0
for(const [key,[at,n]] of Object.entries(index)){
  const raw=inflateSync(world.subarray(at,at+n))
  for(const [id,x,y,z,a,sx,,sz] of JSON.parse(raw.subarray(4,4+raw.readUInt32LE()))[0]){
    if(!(id>=24&&id<38||id>=50&&id<64))continue
    const small=id>=50,lip=(small?5.91:7.57)*sz,deck=small?.308:.3205
    const c=Math.cos(a),s=Math.sin(a),point=(u,v)=>[x+c*u-s*v,z+s*u+c*v]
    const ground=(u,v)=>height(...point(u,v))
    const front=ground(0,lip)
    const walls=[-8,-5,-2,0,2,5,8].flatMap(u=>[-5.5,5.5].map(v=>ground(u*sx,v*sz)))
    for(const u of [-8,8])for(const v of [-3,0,3])walls.push(ground(u*sx,v*sz))
    const low=Math.min(...walls),high=Math.max(...walls)
    const top=ground(0,5.56*sz)
    // Keep the upslope windows above grade. Carry the foundation down
    // the slope instead of levelling the road or changing the footprint.
    const atDoor=Math.max(front,top,...[-.68,.68].flatMap(u=>[5.53*sz,lip].map(v=>ground(u*sx,v))))
    const base=Math.max(y-.49,high-.72,atDoor-.16,Math.min(front+.045,y))
    if(Math.max(front,top)>=y+deck)below++
    if(atDoor>=base+deck)after++
    if(base-y>1.46){extremes.push([x,z,+y.toFixed(2),+(atDoor-y).toFixed(2),+(high-low).toFixed(2),sx,sz])}
    if(high>y+.95)buried++
    if(high>base+.95)now++
    const tread=clamp(1.37*sx,.88,1.75)
    let rows=0,rise=0,min=Infinity
    if(base+deck-front>.226){
       // Fit a short flight to the slope beyond the landing. Leave a gap
       // to any street edge. Steeper or obstructed sets need individual work.
       let good=false
       for(let k=1;k<=10;k++){
          const d=lip+.307*k
          const shelf=ground(0,d)
          const total=base+deck-shelf
          if(total/(k+1)>.207)continue
          const h=total/(k+1)
          if(h<.087)break
          good=true;rows=k;rise=h
          break
       }
       if(!good)steep++
       else{
          for(const l of geo.local(x,z).lines)if(l.t>=0){
             for(let k=0;k<=rows;k++)for(let i=-2;i<=2;i++){
                const [u,v]=point(i*.25*tread,lip+k*.307)
                const q=project(u,v,l.a,l.b)
                min=Math.min(min,q.d-lineWidth(l,q)*.5)
             }
          }
          if(min<.55){rows=0;rise=0;short++}
          else nearest=Math.min(nearest,min)
       }
    }
    const rx=Math.round(x*10),rz=Math.round(z*10),name=rx+','+rz
    assert(!ids.has(name)&&Number.isFinite(base))
    ids.add(name)
    const q=Buffer.alloc(28)
    q.writeInt32LE(rx);q.writeInt32LE(rz,4);q.writeFloatLE(base,8)
    q.writeFloatLE(rise,12);q.writeFloatLE(tread,16);q.writeInt32LE(rows,20)
    q.writeFloatLE(Math.max(0,base-low+.19),24)
    pack.push(q)
    all++;if(rows)pads++;steps+=rows
  }
}
const report={buildings:all,thresholdAtOrBelowGroundBefore:below,thresholdAtOrBelowGroundAfter:after,
  highGradeBefore:buried,highGradeAfter:now,stairs:pads,treads:steps,excludedForRoad:short,excludedForRise:steep,minimumRoadGap:nearest}
write(root+'sills.bin',Buffer.concat(pack))
write('output/apron-study/sills.json',JSON.stringify(report,null,2))
write('output/apron-study/steep.json',JSON.stringify(extremes))
assert(after===0&&now===0&&nearest>=.55)
console.log(report)
