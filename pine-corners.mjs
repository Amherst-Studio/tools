// Paving only. The road graph still passes through the original junctions.
// Curve extents are local estimates from the 2025 MassGIS aerial. Match
// each outgoing edge to its municipal width, then round the outside turn.
import map from './map-native.mjs'
import {edgeWidth} from './widths.mjs'
import {inside} from '../src/geo.js'
const roads=map.roads.filter(r=>r[1]>=0)
const add=([x,z],[u,v],s)=>[x+s*u,z+s*v]
const cross=([x,z],[u,v])=>x*v-z*u
const cells=new Map()
function paving(poly){
  const xs=poly.map(p=>p[0]),zs=poly.map(p=>p[1])
  const minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs)
  const entry={minX,minZ,maxX,maxZ,p:poly.flat()}
  for(let i=Math.floor(minX/144);i<=Math.floor(maxX/144);i++)
    for(let j=Math.floor(minZ/144);j<=Math.floor(maxZ/144);j++){
       const k=[i,j].join()
       if(!cells.has(k))cells.set(k,[])
       cells.get(k).push(entry)
    }
}
for(const [x,z,reach,ids]of [
 [585.1,-3206.2,6.6,[2755,990,2525]],
 [494.2,-2567.1,6.1,[486,729,2528]],
 [150.3,-2546.7,7.7,[4863,4853,2528]],
 [116.7,-2537.2,4.6,[975,4853]],
 [-89.848,-2610.635,3.1,[975,992]],
 [-329.7,-2765,6.45,[975,651,2206,2342]],
 [-519.815,-2325.746,5.4,[723,2662]],
 [-720.2,-2297,4.8,[723,651]]
]){
  const rays=[]
  for(const id of ids){
    const [,t,p]=roads[id]
    const k=p.findIndex((u,j)=>j%2===0&&u===x&&p[j+1]===z)
    if(k<0)throw Error('Moved Pine approach '+id)
    for(const j of [k-2,k+2])if(j>=0&&j<p.length){
       const dx=p[j]-x,dz=p[j+1]-z,l=Math.hypot(dx,dz)
       const w=edgeWidth(t,p,Math.max(k,j),j>k?0:1)*.5
       rays.push({d:[dx/l,dz/l],n:[-dz/l,dx/l],w,a:Math.atan2(dz,dx)})
    }
  }
  rays.sort((a,b)=>a.a-b.a)
  for(let j=0;j<rays.length;j++){
    const a=rays[j],b=rays[(j+1)%rays.length]
    const angle=(b.a-a.a+2*Math.PI)%(2*Math.PI)
    if(angle<.51||angle>2.61)continue
    const p=add([x,z],a.n,a.w),q=add([x,z],b.n,-b.w)
    const t=cross([q[0]-p[0],q[1]-p[1]],b.d)/cross(a.d,b.d)
    if(t< -1||t>13)throw Error('Outside return '+x)
    const origin=add(p,a.d,t)
    const arc=[]
    // The first and last tangents run back inside the half-meter
    // pavement raster. No overlapping meshes or extra collision edges.
    for(let k=0;k<=12;k++){
       const f=k/12
       arc.push(add(add(origin,a.d,reach*(1-f)**2),b.d,reach*f*f))
    }
    paving([[x,z],add(arc[0],a.n,-1),...arc,add(arc.at(-1),b.n,1)])
  }
}
// State turns away from the walk immediately, leaving a triangular apron
// behind the east landing. Follow that flare instead of widening all State.
paving([[-721.4,-2299],[-720.5,-2305.5],[-713.4,-2311.64],[-708.3,-2310.5],
        [-707.7,-2307.2],[-706.6,-2305.1],[-704.3,-2303.14],[-701.5,-2302.27],[-701.4,-2298.5]])
export function pineReturn(key,x,z){
 const group=cells.get(key)
 return group?.some(a=>x>=a.minX&&x<=a.maxX&&z>=a.minZ&&z<=a.maxZ&&inside(x,z,a.p))||false
}
export function pineSurface(key,pixels){
 const forms=cells.get(key)
 if(!forms)return
 const [x,z]=key.split(',').map(v=>+v*144)
 for(const {minX,minZ,maxX,maxZ,p} of forms)
 for(let j=Math.max(0,Math.floor(2*(minZ-z)));j<Math.min(288,2*(maxZ-z));j++)
 for(let i=Math.max(0,Math.floor(2*(minX-x)));i<Math.min(288,2*(maxX-x));i++){
    if(inside(x+(i+.5)*.5,z+(j+.5)*.5,p))pixels.set([89,86,101],(288*j+i)*4)
 }
}
