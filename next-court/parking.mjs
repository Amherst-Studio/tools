// Town PARKING 111 north of the next entrance. Keep the measured 2009
// edge. Trim the 2025 paint estimates to the paving where the dates disagree.
import assert from 'node:assert/strict'
import lot from './lot-east.json' with {type:'json'}
import walk from './east.json' with {type:'json'}
import marks from './paint.json' with {type:'json'}
import {inside} from '../../src/geo.js'
import {plane} from '../site-tools.mjs'
import {height} from '../graded-height.mjs'
import {eastLift} from './shared-east.mjs'
import {aisle} from './aisle.mjs'

const ring=lot.exterior.flat()
// The northeastern public walk stops on the interior of a long paving
// edge. Give both surfaces its exact endpoint before the shared height
// fade. Retain the two source surveys unaltered and verify this one join.
const [xEnd,zEnd]=walk.publicEdge[1]
const ends=walk.exterior.filter(([x,z])=>Math.hypot(x-xEnd,z-zEnd)<.012)
assert.equal(ends.length,1,'Verify SWALK 1733 clip')
const end=ends[0]
const paving=lot.triangles.flatMap(tri=>{
 for(let i=0;i<3;i++){
   const a=tri[i],b=tri[(i+1)%3],c=tri[(i+2)%3]
   const u=b[0]-a[0],v=b[1]-a[1],x=end[0]-a[0],z=end[1]-a[1]
   const t=(x*u+z*v)/(u*u+v*v)
   if(t>0&&t<1&&Math.abs(u*z-v*x)<.00001*Math.hypot(u,v))
      return [[a,end,c],[end,b,c]]
 }
 return [tri]
})
assert.equal(paving.length,lot.triangles.length+1,'Check lot and SWALK junction')

export function drape(poly,emit){
 let area=0
 plane(poly,p=>{
  for(let i=2;i<p.length;i++){
   const [a,b,c]=[p[0],p[i-1],p[i]]
   const d=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
   if(Math.abs(d)<1e-7)continue
   area+=Math.abs(d)/2
   emit((d<0?[a,b,c]:[a,c,b]).map(([x,z])=>[x,height(x,z)+eastLift(x,z),z]))
  }
 })
 return area
}

export function bayStrip([a,b],trim=true){
 const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz),u=dx/length,v=dz/length
 const edge=(t,r)=>[a[0]+t*u-v*r,a[1]+t*v+u*r]
 function end(t,dir){
  // No separator runs into the public path. Preserve the photographed
  // length unless the discrepancy between surveys actually affects it.
  if(trim)for(let j=0;j<28;j++){
    if([-.071,0,.071].every(r=>inside(...edge(t-dir*.012,r),ring)))return t
    t+=dir*.01
  }
  assert(!trim,'Review parking limit near '+a)
  return t
 }
 const l=end(0,1),r=end(length,-1)
 return [edge(l,-.05),edge(l,.05),edge(r,.05),edge(r,-.05)]
}
export function parking(m,detail){
 let area=0
 for(const t of paving)area+=drape(t,points=>{
    for(const [x,y,z] of points){
      m.pos.push(x,y,z)
      m.col.push(-32,(.8*x+.6*z)/4.75,(.8*z-.6*x)/4.75)
    }
 })
 assert(Math.abs(area-lot.area)<.00001,'Parking area')
 const white=pts=>m.tri(...pts.map(([x,y,z])=>[x,y+.007,z]),'#c2beb1')
 for(const line of [...marks.west,...marks.east]){
   const poly=bayStrip(line)
   const painted=drape(poly,white)
   assert(Math.abs(painted-.1*Math.hypot(poly[2][0]-poly[1][0],poly[2][1]-poly[1][1]))<.00001)
 }
 // The 4 rails and 6 slashes share their intersections. The faint
 // flanking marks do not establish glyphs or a sign's wording.
 const hatch=aisle(marks,bayStrip).reduce((sum,poly)=>sum+drape(poly,white),0)
 assert(Math.abs(hatch-2.19118255)<.00001,'Check hatched aisle')
}
