// Bake a low-frequency wear mask in the red channel of solid pavement only.
// Green and blue retain the asphalt class. Alpha is always the NOAA raster.
// Tire bands at plausible offsets are artwork, not a survey of actual wear.
import {roadProfiles,edgeWidth,villageDrives} from './widths.mjs'
import {clamp} from '../src/geo.js'
import survey from '../src/road-survey.json' with {type:'json'}
import map from './map-native.mjs'
const tags=new Map(map.roads.filter(r=>r[1]>=0).map((r,i)=>[r[2],survey.tags[survey.wayIds[i]]||{}]))
const narrow=new Set(map.roads.filter(r=>r[1]>=0).filter((r,i)=>villageDrives.has(i)).map(r=>r[2]))
const stamp=new Float32Array(288*288)
export function finish(cell,rgb){
 stamp.fill(0)
 const ox=cell.i*144,oz=cell.j*144
 for(const {path:p,k,a,b,name,t} of cell.lines){
   if(!roadProfiles.has(p))continue
   const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz)
   if(d<.01)continue
   const u=dx/d,v=dz/d,tag=tags.get(p)
   const one=tag.oneway==='yes'||tag.oneway==='-1'
   const drive=narrow.has(p)
   const lanes=Number(tag.lanes)||(one||drive?1:2)
   const radius=Math.max(edgeWidth(t,p,k,0),edgeWidth(t,p,k,1))/2
   const x0=Math.max(0,Math.floor((Math.min(a.x,b.x)-ox-radius)*2))
   const x1=Math.min(288,Math.ceil((Math.max(a.x,b.x)-ox+radius)*2))
   const z0=Math.max(0,Math.floor((Math.min(a.z,b.z)-oz-radius)*2))
   const z1=Math.min(288,Math.ceil((Math.max(a.z,b.z)-oz+radius)*2))
   for(let j=z0;j<z1;j++)for(let i=x0;i<x1;i++){
     const idx=j*288+i,at=idx*4
     const solid=rgb[at]===89&&rgb[at+1]===86&&rgb[at+2]===101
     if(!solid&&!drive)continue
     const x=ox+.25+i*.5-a.x,z=oz+.25+j*.5-a.z
     const along=x*u+z*v,across=Math.abs(z*u-x*v)
     const fraction=clamp(along/d),half=edgeWidth(t,p,k,fraction)/2
     const r=Math.hypot(across,along-fraction*d)
     if(r>=half)continue
     // An antialiased stroke can leave a contiguous strip of ambiguous
     // pixels on diagonal sections. Classify by the actual swept radius
     // at each 50 cm texel center, including the round end cap.
     if(drive&&!solid)rgb.set([89,86,101],at)
     if(Math.abs(along-fraction*d)>.36)continue
     const lane=Math.min(3.48,(2*half-.87)/lanes)
     const laneCenter=lanes===1?0:lanes===2?lane/2:Math.round(across/lane)*lane
     const track=(Math.abs(across-laneCenter)-.824)
     const tire=Math.exp(-track*track/.23)
     const dist=half-across
     const shoulder=Math.exp(-dist*dist/.39)
     const value=Math.max(shoulder*.74,tire*(t>=2?1:.71))
     stamp[idx]=Math.max(stamp[idx],value)
   }
 }
 for(let i=0;i<stamp.length;i++)if(stamp[i]>.035)rgb[i*4]=89-Math.round(10*stamp[i])
}
