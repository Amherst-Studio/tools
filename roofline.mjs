// Resolve both render distances against one source. The median is a roof
// elevation relative to the game terrain at the center of the building.
import {facades} from './district-plan.mjs'
import {terrain} from './terrain.mjs'
import audit from '../src/downtown-roofs.json' with {type:'json'}
export const roofHeights=new Map(audit.results.filter(r=>r.status==='accepted').map(r=>[r.x+','+r.z,r.median]))
export function roofline(x,z,floors){
  const measured=roofHeights.get(x+','+z)
  const site=facades.get(x+','+z)
  if(site)return {levels:site.levels,height:measured??(site.y-terrain(x,z))}
  const fallback=z>1300&&z<1660&&x> -525?3:2
  const levels=Math.max(1,Math.min(10,floors||(measured?Math.round((measured-.48)/3.52):fallback)))
  return {levels,height:measured??(levels*3.38+.8)}
}
