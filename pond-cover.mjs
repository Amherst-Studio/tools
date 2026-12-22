// A single metric field is sampled when shading a tile and when planting
// its understory. Layers are path, sand, lot, and marsh respectively.
import {near,groundPath,south,spur,deck,lot,beach,sand,polygonGap,smooth,barGap,Y,bank,jackson} from './pond-bank.mjs'
import {clamp} from '../src/geo.js'
import {deflateRawSync} from 'node:zlib'
import {writeFileSync} from 'node:fs'
const N=1024,ox=-480,oz=-3264
const pixels=Buffer.alloc(N*N*4)
function mask(channel,x,z,u,v,fn){
 for(let j=Math.max(0,(z-oz)*2|0);j<=Math.min(N-1,Math.ceil((v-oz)*2));j++)for(let i=Math.max(0,(x-ox)*2|0);i<=Math.min(N-1,Math.ceil((u-ox)*2));i++){
   const at=(j*N+i)*4+channel
   pixels[at]=Math.max(pixels[at],Math.round(255*clamp(fn(ox+(i+.5)/2,oz+(j+.5)/2))))
 }
}
function way(pts,width){
 for(let j=1;j<pts.length;j++){
   const [x,z]=pts[j-1],[u,v]=pts[j],line=[pts[j-1],pts[j]]
   mask(0,Math.min(x,u)-6,Math.min(z,v)-6,Math.max(x,u)+6,Math.max(z,v)+6,(e,s)=>{
     const q=near(e,s,line)
     const f=typeof width==='number'?width:width(j,q.f)
     const widthNoise=.074*Math.sin(e*1.79+s*.47)+.103*Math.sin(s*2.13-e*.67)+.051*Math.sin(e+s*.21)
     return smooth(f+.66,f-.55,q.d+widthNoise)
   })
 }
}
way(groundPath,(j,t)=>j<4?1.73:j<5?1.69-.52*t:j===5?1.19-.29*t:.925)
way(south,1.12);way(spur,1.326)
way([[-374,-3021],[-370,-3019],[-366,-3016]],1.51)
mask(0,-158,-2941,-138,-2924,(x,z)=>smooth(1.65,.2,polygonGap(x,z,deck)))
mask(1,-394,-3041,-340,-2993,(x,z)=>smooth(3.6,-1.15,polygonGap(x,z,sand)+.58*Math.sin(x*1.8+z*.76)))
mask(1,-221,-2946,-141,-2873,(x,z)=>smooth(4.68,-2.33,polygonGap(x,z,beach)+.36*Math.sin(x*1.08-z*.16)))
mask(2,-461,-3013,-422,-2973,(x,z)=>smooth(.43,-.23,polygonGap(x,z,lot)))
mask(3,-201,-3006,-35,-2908,(x,z)=>bank(x,z)<-.1?smooth(2.8,-1.13,barGap(x,z)+.55*Math.cos(x+1.3*z)+.31*Math.sin(z*1.7-x)):0)
export const sample=(x,z,t=0)=>{
 const i=Math.floor(2*(x-ox)),j=Math.floor(2*(z-oz))
 return (i>=0&&j>=0&&i<N&&j<N)?pixels[4*(j*N+i)+t]/255:0
}
export function saveCover(){
 const data=deflateRawSync(pixels)
 writeFileSync('Unity/Assets/Resources/PondLand.bytes',data)
 console.log('Land cover',data.length,'bytes')
}
