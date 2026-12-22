// Each inland ring needs its own terrestrial land cover. The original
// browser vector tiles paint the outside of multipolygons solid blue.
import {createCanvas} from '@napi-rs/canvas'
import water from '../src/reservoirs.json' with {type:'json'}
const boards=new Map([['99,80','QUABBIN'],['17,-24','ATKINS'],['41,11','HAWLEY'],['43,7','HILL']])
const islands=new Map()
for(const r of water.waters)for(const ring of r.loops.slice(1)){
 const xs=ring.map(p=>p[0]/144),zs=ring.map(p=>p[1]/144)
 for(let i=Math.floor(Math.min(...xs));i<=Math.max(...xs);i++)
 for(let j=Math.floor(Math.min(...zs));j<=Math.max(...zs);j++){
   const key=[i,j].join()
   if(!islands.has(key))islands.set(key,[])
   islands.get(key).push(ring)
 }
}
export const waterTile=k=>islands.has(k)||boards.has(k)
export function islandMask(g){
 for(const r of water.waters)for(const ring of r.loops.slice(1)){
  g.beginPath()
  for(let [x,z]of ring)g.lineTo(x,z)
  g.fill()
 }
}
export function shoreTile(key,meta,pixels,original){
 if(boards.has(key)){
  // The browser's introductory board is not a surveyed roadside sign.
  if(original.length!==108*24||meta[2].length!==2||meta[2].some(s=>s[0]!==boards.get(key)+' RESERVOIR'))
   throw Error('Reinspect board geometry at '+key)
  original=Buffer.alloc(0)
  meta[2]=[]
 }
 if(islands.has(key)){
  const [i,j]=key.split(',').map(Number)
  const c=createCanvas(288,288),g=c.getContext('2d')
  g.scale(2,2);g.translate(-i*144,-j*144)
  for(const path of islands.get(key)){
    g.beginPath()
    for(let [x,z] of path)g.lineTo(x,z)
    g.fill()
  }
  const mask=g.getImageData(0,0,288,288).data
  for(let a=0;a<mask.length;a+=4){
   if(mask[a+3]<128||pixels[a+2]<pixels[a]*1.54)continue
   // Alpha retains the original NOAA class, including unknown values.
   pixels.set([146,155,67],a)
  }
  c.width=c.height=1
 }
 return original
}
