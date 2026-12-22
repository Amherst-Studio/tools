// Drive 574, 497 East Pleasant. See entrance-574.json for sources.
// Town PAVE_MARK 4356–4368 (2009) fitted to exposed 2025 MassGIS marks.
// Most are obscured, with ±0.40 m position uncertainty. The 102 mm width
// uses the project's pale parking paint. The yellow polygon (±0.25 m)
// conveys no sign, regulation, lettering or assumed change in elevation.
import site from '../src/entrance-574.json' with {type:'json'}
import {inside} from '../src/geo.js'

export function accessPaint(graphic,stripe){
 const lane=[...site.northEdge,...site.southTravelEdge.slice().reverse()].flat()
 if(!site.yellowStrip.every(([x,z])=>inside(x,z,lane)))throw Error('Drive 574 yellow edge outside lane')
 graphic(site.yellowStrip,1)

 // The fitted endpoints already stop ~8 cm inside the lane edge and
 // ~10 cm short of the walk. Check both sides before terrain splitting.
 const bay=site.parkingStrip.flat(),width=.102
 for(const {id,estimated2025:[a,b]} of site.parkingLines){
   const dx=b[0]-a[0],dz=b[1]-a[1],f=(width/2+.002)/Math.hypot(dx,dz)
   for(const [x,z] of [a,b])for(const s of [-f,f])
     if(!inside(x-s*dz,z+s*dx,bay))throw Error('Drive 574 separator outside bay '+id)
   stripe(a,b,width,0)
 }
}
