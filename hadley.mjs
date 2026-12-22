// Replaces just the affected anchors, leaving the street graph, land class
// and the independent Route 9 pavement and traffic-control layers intact.
import {Model} from '../src/models.js'
import {world,wings,tile,local,onLot} from './hadley-frame.mjs'
import {buildings} from './hadley-buildings.mjs'
import {parking} from './hadley-lots.mjs'
const replaced=[[-2689.9,3727.8],[-2625.8,3808.5],[-2825,3577.4],[-2831.1,3635.3],[-2789.1,3514.1],[-2737.8,3477.7],[-2899.9,3619.6]]
const parcel=(x,z)=>replaced.some(([a,b])=>x===a&&z===b)
export function district(region,pack,u32){
 const cells=new Map()
 function get(key){
    if(!cells.has(key))cells.set(key,{near:new Model(),far:new Model(),items:[],collision:[]})
    return cells.get(key)
 }
 // The far silhouette uses exactly the corresponding near tile. A turn
 // through the parking lot never depends on the centroid of a 390 m wall.
 function distribute(model,slot){
    const p=model.pos,c=model.col
    for(let i=0;i<p.length;i+=9){
       const key=tile((p[i]+p[i+3]+p[i+6])/3,(p[i+2]+p[i+5]+p[i+8])/3)
       const out=get(key)[slot]
       out.pos.push(...p.slice(i,i+9))
       if(slot==='near'&&c[i]===0&&c[i+1]===0&&c[i+2]===1){
          const walk=Math.abs(p[i+1]-p[i+4])+Math.abs(p[i+4]-p[i+7])<.72
          for(let j=i;j<i+9;j+=3){
             const [u,v]=local(p[j],p[j+2])
             const U=Math.abs(p[i]-p[i+3])+Math.abs(p[i]-p[i+6])>Math.abs(p[i+2]-p[i+5])+Math.abs(p[i+2]-p[i+8])?u:v
             out.col.push(-3,(walk?u:U)/3.24,(walk?v:p[j+1])/3.24)
          }
       }else out.col.push(...c.slice(i,i+9))
    }
 }
 const site=buildings(),lot=parking(region)
 distribute(site.m,'near');distribute(site.far,'far');distribute(lot.m,'near')
 for(const b of lot.boxes)get(tile(...b)).collision.push(b)
 for(const b of lot.instances)get(tile(b[1],b[3])).items.push(b)
 for(const [x,z]of replaced)get(tile(x,z))
 for(const [name,{p}]of Object.entries(wings)){
    const pts=p.flatMap(([u,v])=>world(u,v)),X=pts.filter((n,i)=>!(i%2)),Z=pts.filter((n,i)=>i%2)
    const w=Math.max(...X)-Math.min(...X),d=Math.max(...Z)-Math.min(...Z),x=Math.min(...X)+w/2,z=Math.min(...Z)+d/2
    get(tile(x,z)).collision.push([x,z,w,d,0,pts])
 }
 const [x,z]=world(177.1,-164.6)
 get(tile(x,z)).collision.push([x,z,.83,7.26,-.595,[]])
 for(let i=-22;i<=-17;i++)for(let j=23;j<=27;j++)get(i+','+j)
 const skyline=[u32(replaced.length),Buffer.from(Float32Array.from(replaced.flat()).buffer)]
 for(const [key,{far}]of cells)if(far.pos.length){
    const body=pack(far)
    skyline.push(Buffer.from(Int32Array.from(key.split(',').map(Number)).buffer),u32(body.length),body)
 }
 // The original fixed mesh also contains the building across Route 9.
 // Keep that entire out-of-site building. Replace the old two-post placard.
 function trim(key,raw){
    if(key==='-19,24')return Buffer.alloc(0)
    if(key!=='-20,24')return raw
    const n=raw.length/2,xyz=[],colors=[]
    for(let i=0;i<n;i+=36){
       const v=local(raw.readFloatLE(i),raw.readFloatLE(i+8))[1]
       if(v>=-196)continue
       xyz.push(raw.subarray(i,i+36));colors.push(raw.subarray(i+n,i+n+36))
    }
    return Buffer.concat([...xyz,...colors])
 }
 function apply(key,meta,pixels,raw){
    const {items,collision,near}=get(key)
    meta[0]=meta[0].filter(([id,x,y,z])=>!parcel(x,z))
    meta[0].push(...items)
    meta[1]=meta[1].filter(([x,z])=>!parcel(x,z))
    meta[1].push(...collision)
    if(key==='-19,24')meta[2]=meta[2].filter(row=>row[0]!=='HAMPSHIRE MALL')
    const [i,j]=key.split(',').map(Number)
    for(let n=0;n<pixels.length;n+=4){
       const x=i*144+((n>>2)%288)*.5+.25,z=j*144+Math.floor(n/1152)*.5+.25
       if(!onLot(x,z))continue
       pixels[n]=89;pixels[n+1]=86;pixels[n+2]=101
    }
    return [trim(key,raw),pack(near)]
 }
 return {cells,apply,skyline:Buffer.concat(skyline)}
}
