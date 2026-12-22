// TOA09 ROAD 5 and two public walks west of North Whitney. Keep the
// measured mouth inside signed apron 95. Signed distance in aprons.R
// already represents the four curved returns, so opaque street pixels
// finish inside the feathered edge, never across it.
import j from './junction.json' with {type:'json'}
const lawn=[111,139,67],pave=[89,86,101]
const saturate=t=>Math.min(1,Math.max(0,t))
function distance(x,z,p,open=false){
 let best=Infinity,inside=false
 for(let i=0,k=p.length-1;i<p.length;k=i++){
  if(open&&i===0)continue
  const [a,b]=p[k],[c,d]=p[i],u=c-a,v=d-b
  if((b>z)!==(d>z)&&x<a+(z-b)*u/v)inside=!inside
  const s=saturate(((x-a)*u+(z-b)*v)/(u*u+v*v||1))
  best=Math.min(best,(x-a-u*s)**2+(z-b-v*s)**2)
 }
 return Math.sqrt(best)*(open||!inside?1:-1)
}
export function whitneyApron(key,rgba){
 if(key!=='4,7')return
 for(let b=3;b<173;b++)for(let a=2;a<92;a++){
  const x=576.25+.5*a,z=1008.25+.5*b,k=(288*b+a)*4
  const r=rgba[k],g=rgba[k+1],blue=rgba[k+2]
  const asphalt=r>=79&&r<=89&&g===86&&blue===101
  // Restore the original walk underlay to maintained turf, never a
  // seedable meadow. This removes only the old beige brush near 6330
  // and 6424, not the adjoining driveways. Their raised -28 mesh
  // and standard protectWalk supply the finished walking surface.
  const tan=r>146&&g>146&&blue>67&&x>585&&x<601&&
    j.walks.some(w=>distance(x,z,w)<1.65)
  if(tan)rgba.set(lawn,k)
  if(z<1029||z>1073)continue
  const edge=distance(x,z,j.road)
  if(edge>1.35)continue
  // Blend the surveyed curb limits onto the existing OSM carriageways
  // beyond both stop bars. Use ROAD 5 without offsets at the corners.
  const t=saturate(Math.min((x-577)/9,(622-x)/10,(z-1029)/8,(1073-z)/9))
  if(!t)continue
  const w=t*t*(3-2*t)
  const old=Math.min(distance(x,z,j.westEast,true)-3.048,
                     distance(x,z,j.northSouth,true)-3.3528)
  const d=old+w*(edge-old)
  // The red return field extends 13 m from the junction, clipped to
  // the surveyed road. Within 11 m use its subpixel outer edge.
  const radius=Math.hypot(x-599,z-1050.2)
  const cover=.46*saturate((11.25-radius)/1.25)
  // The calibrated stop bars stay inside the OSM lane. At the outer
  // 457 mm corners keep the west pavement and finish the two east
  // antialiased samples through the 67 mm material sampling jitter.
  // Preserve continuous west shoulder through the bar and return. The
  // quantized edge lost three consecutive samples 2.3 m from center.
  const stop=(z===1051.25&&x>=585.25&&x<=588.75)||
             (z===1048.75&&(x===610.75||x===611.25))
  if(stop||d<.06-cover) {
   if(!asphalt)rgba.set(pave,k)
  } else if(w>.04 && (asphalt||r<146&&blue>67||tan))rgba.set(lawn,k)
 }
}
