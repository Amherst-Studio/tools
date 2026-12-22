import edges from './edges.json' with {type:'json'}
import {schoolFrame} from '../../school-sites.mjs'
import {westGround} from '../../wildwood/west-ground.mjs'
// The east apron fans into 2277 and the school lot. Preserve the separate
// bus approach there and the existing side drive beyond the south bend.
export function limitsAt(z){
 const rows=edges.rows
 const hi=rows.findIndex(q=>q[0]>=z)
 if(hi<=0)return null
 const a=rows[hi-1],b=rows[hi],t=(z-a[0])/(b[0]-a[0])
 return [1,2].map(k=>a[k]==null||b[k]==null?null:a[k]+t*(b[k]-a[k]))
}
export function applyApron(key,pixels){
 if(key!=='0,2')return
 // The pre-existing yard field already owns the walk and lot edges.
 const owned=new Set()
 westGround(schoolFrame('wild'),(i,j,r,g)=>{if(g>1)owned.add(i+(j-576)*288)})
 for(let j=0;j<94;j++){
   const z=288+.5*j+.25,[w,e]=limitsAt(z)
   for(let i=68;i<114;i++){
     const x=.5*i+.25,k=4*(i+j*288)
     if(e===null && x>=(z<310?43:44.5))continue
     // Cover the crossing ends and the gap between the west rails.
     // The 0.5 m centres alone miss the 45 mm join to the scored slabs.
     const tip=(x===36.75&&z>=306.25&&z<=307.25)||(x===45.25&&(z===308.75||z===309.25))
     // Registered ROAD 5 continues into the school loop north of
     // the east ramp. Carry this mouth up to the signed SWALK 7330
     // field. Its protected samples own the true outer curb.
     const mouth=z>302.5 && z<307.5
     const paved=tip||(x>=w && (mouth||e===null||x<=e))
     if(owned.has(k/4))continue
     const was=pixels[k]>=79&&pixels[k]<=89&&pixels[k+1]===86&&pixels[k+2]===101
     if(was===paved)continue
     pixels.set(paved?[89,86,101]:[111,139,67],k)
   }
 }
}
