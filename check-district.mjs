// Read back the streamed meshes, including sign UVs, approach elevations
// and parking, without reconstructing any meshes from the generator.
import {readFileSync as read} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {strict as assert} from 'node:assert'
import {loadImage} from '@napi-rs/canvas'
import {blocks,signs,swatch,shelfFronts} from './district-plan.mjs'
import {mainBays} from './district-walk.mjs'
import {height} from './graded-height.mjs'
import map from '../src/map.json' with {type:'json'}
import {project} from '../src/geo.js'
const root='Unity/Assets/StreamingAssets/Amherst/',idx=JSON.parse(read(root+'index.bin'))
const data=read(root+'world.bin'),tiles=new Map()
const atlas=await loadImage('Unity/Assets/Resources/DistrictSigns.png')
assert(atlas.width===2048&&atlas.height===2048)
const doorways=new Set(),cases=new Set(),facade=[],trees=[],cars=[]
const rideIndex=process.argv.indexOf('--ride')
const overlays=process.argv.includes('--overlay')
const materials=new Map([-6,-17,-18,-19,-20].map(tag=>[tag,[]]))
const plotted=[]
let panes=0
for(const [x,z]of blocks){
 const cell=[Math.floor(x/144),Math.floor(z/144)].join()
 if(tiles.has(cell))continue
 const [o,n]=idx[cell],t=inflateSync(data.subarray(o,o+n)),e=t.readUInt32LE()+4
 const [items,buildings]=JSON.parse(t.subarray(4,e))
 tiles.set(cell,buildings)
 for(let item of items){
   if(item.length===10&&item[9]===1)trees.push(item)
   if(item[0]>=44&&item[0]<=49)cars.push(item)
 }
 const raw=t.subarray(e+288*288*4),off=raw.length/2
 for(let j=0;j<off;j+=36){
   const k=off+j,tag=raw.readFloatLE(k),u=raw.readFloatLE(k+4)
   if((overlays||rideIndex>=0)&&materials.has(tag)){
     materials.get(tag).push([0,12,24].map(l=>[raw.readFloatLE(j+l),raw.readFloatLE(j+l+8),raw.readFloatLE(j+l+4)]))
   }
   if(tag===-4&&u>=1000){
     panes++
     if(u>=3000)doorways.add(signs[Math.round(u-3000)])
     else if(u>=2000)cases.add(signs[Math.round(u-2000)])
   }
   if(tag!==-20)continue
   let id=-1
   for(let l=0;l<36;l+=12){
     const U=raw.readFloatLE(k+l+4)*2048,V=(1-raw.readFloatLE(k+l+8))*2048
     const name=Math.floor(U/512)+4*Math.floor(V/100)
     assert(signs[name]&&[7,505].includes(U%512)&&[5,95].includes(V%100),'texture bleed')
     if(id<0)id=name
     assert(id===name)
   }
   const pt=l=>[raw.readFloatLE(j+l),raw.readFloatLE(j+l+4),raw.readFloatLE(j+l+8)]
   const [a,b,c]=[0,12,24].map(pt)
   const [x,y,z]=a.map((v,i)=>(v+b[i]+c[i])/3)
   const rise=y-height(x,z)
   assert(rise>(signs[id]==='Unitarian Meetinghouse'?.37:1.6)&&rise<19,'sign crossed grade '+signs[id])
   facade.push({name:signs[id],x,y,z})
 }
}
let fronts=0
for(const [x,z,,, ,faces]of blocks){
 const coords=map.buildings.find(r=>r[0]===x&&r[1]===z)[7]
 const tile=tiles.get([Math.floor(x/144),Math.floor(z/144)].join())
 const house=tile.find(r=>r[0]===x&&r[1]===z)
 assert.deepEqual(house[5],coords)
 plotted.push(house)
 for(const [edge,[kind,,names]]of Object.entries(faces)){
   let [a,b,c,d]=coords.concat(coords).slice(edge*2,edge*2+4)
   for(const name of names){
     const found=facade.filter(v=>v.name===name&&project(v.x,v.z,{x:a,z:b},{x:c,z:d}).d<.86)
     assert.equal(found.length,2,'front on wrong edge '+[name,edge])
     if(!['bank','modern'].includes(kind))assert(doorways.has(name),'missing entry '+name)
     assert.equal(swatch(name).index,signs.indexOf(name))
     fronts++
   }
 }
}
assert.deepEqual(cases,new Set(shelfFronts))
for(const {x,z,id}of mainBays){
 assert.equal(cars.filter(c=>c[0]===id&&c[1]===x&&c[3]===z).length,Number(!!id))
 if(id)assert(!cars.some(c=>Math.hypot(x-c[1],z-c[3])<5.41&&(x!==c[1]||z!==c[3])))
}
assert(trees.length>=8&&trees.every(([id,x,y,z])=>id>=6&&id<24&&Math.abs(y-height(x,z))<.11))
console.log(blocks.length,'footprints,',fronts,'named storefronts,',facade.length/2,'sign boards,',panes,'glass triangles,',trees.length,'tree wells and',mainBays.length,'Main Street stalls')

if(overlays){
 const {reference}=await import('./common-reference.mjs')
 for(const [file,title,left,north,section]of [
   ['main','Main Street at Pleasant',-436,1511,'02'],
   ['merchants','South Pleasant Street',-482,1594,'03'],
   ['station','Central Fire Station to the meetinghouse',-461,1367,'04'],
   ['shops','North Pleasant Street',-455,1245,'05']
 ]){
   await reference({white:[],materials,trees,cars},{district:true,dir:'output/district-study/',
      scale:7,extent:128,left,north,title,file,buildings:plotted,section})
 }
}

// The asphalt check is independent. A sidewalk mesh or parking space may
// still occupy pixels marked as roadway on the ground below.
if(rideIndex>=0){
 const key=process.argv[rideIndex+1]
 assert(/^[a-z0-9-]+$/.test(key))
 const dir='output/'+key+'/'
 const [header,...rows]=read(dir+'trip.csv','utf8').trim().split(/\r?\n/)
 const yaw=header.split(',').indexOf('yaw_deg')
 assert(yaw>=2)
 const inside=([a,b,c],x,z)=>{
   const side=(p,q)=>(q[0]-p[0])*(z-p[1])-(q[1]-p[1])*(x-p[0])
   const A=side(a,b),B=side(b,c),C=side(c,a)
   return A*B>=0&&A*C>=0&&B*C>=0
 }
 // Tile coverage includes the entire North Pleasant leg. Bucket all
 // walk faces so a single drive sample never scans unrelated campuses.
 const walks=new Map()
 const bin=(x,z)=>(Math.floor(x/5)+2048)*4096+Math.floor(z/5)
 for(const t of [-6,-17,-18,-19].flatMap(id=>materials.get(id))){
   const xs=t.map(p=>p[0]),zs=t.map(p=>p[1])
   const x0=Math.floor(Math.min(...xs)/5),x1=Math.floor(Math.max(...xs)/5)
   const z0=Math.floor(Math.min(...zs)/5),z1=Math.floor(Math.max(...zs)/5)
   if(x1< -87||x0> -62||z1<249||z0>323)continue
   for(let i=x0;i<=x1;i++)for(let j=z0;j<=z1;j++){
     const k=bin(i*5,j*5)
     if(!walks.has(k))walks.set(k,[])
     walks.get(k).push(t)
   }
 }
 const projected=(shape,a,b)=>shape.u*Math.abs(a*shape.c+b*shape.s)+shape.v*Math.abs(b*shape.c-a*shape.s)
 const parked=cars.map(([id,x,,z,theta,w,,d])=>({x,z,c:Math.cos(theta),s:Math.sin(theta),u:w,v:(id===47?2.53:2.43)*d}))
 let clearance=Infinity,nearest=[],firstWalk=[],main=0,north=0
 let checks=0,closest=Infinity,onWalk=0
 for(const line of rows){
   const values=line.split(',').map(Number)
   const [x,z]=values,angle=values[yaw]*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle)
   if(x< -424||x> -320||z<1251||z>1600)continue
   if(x>=-380)main++
   else north++
   // Four separating axes for two oriented rectangles. A positive
   // projection gap is a lower bound on the actual distance.
   const vehicle={c,s,u:.99,v:2.045}
   for(const car of parked){
     const dx=car.x-x-.075*s,dz=car.z-z+.075*c
     if(Math.hypot(dx,dz)>12)continue
     const gap=(a,b)=>Math.abs(dx*a+dz*b)-projected(vehicle,a,b)-projected(car,a,b)
     const sep=Math.max(gap(c,s),gap(-s,c),gap(car.c,car.s),gap(-car.s,car.c))
     if(sep<clearance){clearance=sep;nearest=[x,z,car.x,car.z]}
   }
   for(const u of [-.99,.99])for(const v of [-1.97,2.12]){
     const X=x+u*c+v*s,Z=z+u*s-v*c
     if(walks.get(bin(X,Z))?.some(t=>inside(t,X,Z))){
       if(onWalk===0)firstWalk=[X,Z]
       onWalk++
     }
     for(const bay of mainBays)if(bay.id){
       const a=X-bay.x,b=Z-bay.z,cs=Math.cos(bay.angle),sn=Math.sin(bay.angle)
       closest=Math.min(closest,Math.hypot(Math.max(0,Math.abs(a*cs+b*sn)-2.53*.913),
                                          Math.max(0,Math.abs(b*cs-a*sn)-.913)))
     }
     checks++
   }
 }
 assert(main>100&&north>2000&&walks.size>50)
 console.log('Pleasant and Main',checks,'car corners,',onWalk,'over raised walks, nearest sampled corner to a Main Street bay vehicle',closest.toFixed(2),'m')
 console.log('Minimum separating gap to a parked car',clearance.toFixed(3),'m. Closest pair',nearest.map(n=>n.toFixed(2)).join(', '))
 if(onWalk)console.log('First overlap at',firstWalk)
 assert(clearance>0)
 assert(onWalk===0&&closest>.05)
}
