// The stop point belongs to the network. A boarding pole or a shelter
// can be several metres away, sometimes even outside a mapped turnout.
import {readFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import map from './map-native.mjs'
import {geography,inside,project,dist} from '../src/geo.js'
import {lineWidth} from './widths.mjs'
import {height} from './graded-height.mjs'
import records from '../src/transit.json' with {type:'json'}
const geo=geography(map)
const root='Unity/Assets/StreamingAssets/Amherst/'
const index=JSON.parse(readFileSync(root+'index.bin')),chunks=readFileSync(root+'world.bin')
const items=new Map()
function obstacles(x,z){
 const near=[]
 for(let i=Math.floor((x-26)/144);i<=Math.floor((x+26)/144);i++)
 for(let j=Math.floor((z-26)/144);j<=Math.floor((z+26)/144);j++){
  const key=i+','+j
  if(!index[key])continue
  if(!items.has(key)){
    const [p,n]=index[key],raw=inflateSync(chunks.subarray(p,p+n))
    items.set(key,JSON.parse(raw.subarray(4,4+raw.readUInt32LE()))[0])
  }
  for(const [kind,u,,v,yaw] of items.get(key)){
   if(Math.hypot(x-u,z-v)>25)continue
   const car=kind>=44&&kind<50
   if(car){
     const a=Math.cos(yaw)*1.42,b=Math.sin(yaw)*1.42
     for(let i=-1;i<=1;i++)near.push({x:u+i*a,z:v+i*b,r:1.21})
   }else near.push({x:u,z:v,r:kind<8?.65:.42})
  }
 }
 return near
}
// Approximate centres read across the 2025 overhead survey. Preserve
// the original platform's side of the road when adjusting for lane width.
const roofs={
 49:[-1448.8,-610.9],50:[-1432.2,-597],56:[-903.41,-417.23],62:[-409,-201.7],
 63:[-835.25,-158.3],71:[-753.6,231.4],72:[-685,264.9],73:[-945.2,311.4],
 93:[-394,1169],94:[-368.8,1137],95:[-415.7,1345],96:[-394.7,1356.5],
 104:[307.8,1559.6],108:[639,1574.6],110:[-359.876,1603.98],
 112:[-387.7,1715],113:[-407.9,1729.8]
}
export const point=({x,z,yaw},u,v)=>({x:x+u*Math.cos(yaw)-v*Math.sin(yaw),z:z+u*Math.sin(yaw)+v*Math.cos(yaw),yaw})
const excluded=[],sites=[]
// Village Park platform edges from MassGIS spring 2025. The poles are
// inferred on the concrete, offset from the pedestrian path. Keep the
// source OSM stop locations on the network. PVTA InfoPoint route tables
// 30034, 30035 and 30938 establish service, not exact sign lettering.
const parkStops={
 1408382033:{x:-68.91973,z:-504.48357,routes:['34']},
 1408382024:{x:-41.23792,z:-548.53460,routes:['35','38NS']}
}
for(const p of records.stops){
 const id=+p.stop
 let road=geo.nearest(p.x,p.z,1)
 if(!road||road.d>19)road=geo.nearest(p.x,p.z,0)
 if(!road||road.d>19){excluded.push([p.stop,'no nearby road']);continue}
 const dx=road.b.x-road.a.x,dz=road.b.z-road.a.z
 const side=(dx*(p.z-road.z)-dz*(p.x-road.x)<0?-1:1)
 const yaw=Math.atan2(dz*side,dx*side)
 const radius=lineWidth(road,road)*.5,near=obstacles(p.x,p.z)
 const origin={x:road.x,z:road.z,yaw}
 function clear({x,z},r){
    const {lines,homes}=geo.local(x,z)
    for(const [a,b,w,d,,,,poly] of homes){
      if(Math.abs(x-a)+Math.abs(z-b)>w+d+5)continue
      if(poly?inside(x,z,poly):Math.hypot(x-a,z-b)<Math.min(w,d)/2)return false
    }
    for(const line of lines){
      const q=project(x,z,line.a,line.b)
      if(q.d<lineWidth(line,q)*.5+r)return false
    }
    return !near.some(o=>Math.hypot(o.x-x,o.z-z)<o.r+r)
 }
 function fit(s,wide){
    const samples=wide?[-1.84,-1.25,-.64,0,.64,1.25,1.84].flatMap(a=>[-.81,0,.81].map(b=>point(s,a,b))):[s]
    if(!samples.every(q=>clear(q,wide?.26:.38)))return
    const high=samples.map(q=>height(q.x,q.z)),max=Math.max(...high),min=Math.min(...high)
    if(wide&&max-min>.38)return
    return {...s,y:max+(wide?.148:.122),rise:max-min}
 }
 const pad=parkStops[p.id]
 if(pad){
   const {x,z,routes}=pad
   const pole=fit({x,z,yaw},false)
   if(!pole||p.shelter==='yes')throw Error('Review Village Park platform '+p.stop)
   pole.y=height(x,z)+.085
   pole.onPad=true
   sites.push({p:{...p,routes},pole})
   continue
 }
 let roof,pole
 if(p.shelter==='yes'&&id!==60){
   let [u,v]=roofs[id]||[p.x,p.z]
   const t=(u-road.x)*Math.cos(yaw)+(v-road.z)*Math.sin(yaw)
   const n=Math.max(radius+1.52,(v-road.z)*Math.cos(yaw)-(u-road.x)*Math.sin(yaw))
   outer:for(let a of [0,-.65,.65,-1.25,1.25,-2,2,-3,3,-4,4])
    for(let b of [0,.55,1.1,-.5,1.75,2.4]){
      const q=id===110?{x:u,z:v,yaw:-.032}:point(origin,t+a,n+b)
      roof=fit(q,true)
      if(roof)break outer
    }
 }
 outer:for(let a of [0,.65,-.65,1.35,-1.35,2.25,-2.25,3,-3,4,-4,5,-5,6,-6])
  for(let b of [0,.45,.92,1.52,2.05,2.6]){
   const q=id===110?{x:-356.95,z:1602.01,yaw:-.032}:point(origin,a,Math.max(radius+.68,Math.min(road.d,radius+2.8))+b)
   if(roof){
     const dx=q.x-roof.x,dz=q.z-roof.z
     if(Math.abs(dx*Math.cos(yaw)+dz*Math.sin(yaw))<2.26&&Math.abs(dz*Math.cos(yaw)-dx*Math.sin(yaw))<1.2)continue
   }
   pole=fit(q,false)
   if(pole)break outer
  }
 if(!pole){excluded.push([p.stop,'no clear pole site']);continue}
 if(roof&&dist(roof,pole)>19)roof=undefined
 sites.push({p,pole,roof})
}
export {sites,excluded}
