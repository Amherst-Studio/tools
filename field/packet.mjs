import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {strict as assert} from 'node:assert'
import {label,bank} from './packed.mjs'
import baseline from './baseline.json' with {type:'json'}
import mounts from '../../scripts/field/posts.json' with {type:'json'}
import {height} from '../../scripts/graded-height.mjs'
import {schoolFrame} from '../../scripts/school-sites.mjs'
import packet from '../../src/wildwood-parking.json' with {type:'json'}
const digest=p=>createHash('sha256').update(readFileSync(p)).digest('hex')
const r=x=>Number(x.toFixed(5)), v=p=>p.map(r), dist=(p,q)=>Math.hypot(...p.map((x,j)=>x-q[j]))

const heading=(a,b)=>v([a/Math.hypot(a,b),b/Math.hypot(a,b)])
const [east,south]=heading(1,.073)
const crop={page:12,widthPX:4820,crop:[3020,530,1130,740],station33:[63,431],station34:[734,431],crossingCenter:[492,437],metresPerPixel:30.48/671}
const ref=[41.35,307.61]
function register([x,y]){
 const a=(x-crop.crossingCenter[0])*crop.metresPerPixel,b=(y-crop.crossingCenter[1])*crop.metresPerPixel
 return v([ref[0]-south*a-east*b,ref[1]+east*a-south*b])
}
function clearance([x,z]){
 const d={road:Infinity,walk:Infinity}
 for(let i=Math.floor(2*x)-20;i<Math.floor(2*x)+20;i++)
 for(let j=Math.floor(2*z)-20;j<Math.floor(2*z)+20;j++){
  const a=.5*i+.25,b=.5*j+.25,t=label(a,b),D=Math.hypot(Math.max(0,Math.abs(a-x)-.25),Math.max(0,Math.abs(b-z)-.25))
  if(t==='W'||t==='X')d.walk=Math.min(d.walk,D)
  if(t==='R'||t==='X')d.road=Math.min(d.road,D)
 }
 return {label:label(x,z),grade:r(height(x,z)),road:r(d.road),walk:r(d.walk)}
}
const assemblies=[
 {key:'west',planPx:[453.5,550],old:[32.12,305.57],proposed:[36.29,305.43],facing:heading(.1054,-.9944),oldFacing:heading(.062,-1),walkEdge:[35.46,305.21,.055],roadEdge:[36.96,305.44,0]},
 {key:'east',planPx:[531,324.5],old:[50.94,310.51],proposed:[46.05,309.92],facing:heading(-.0548,.9985),oldFacing:heading(-.02,1),walkEdge:[46.05,309.05,.013],roadEdge:[45.06,309.92,0]}
]
const design={type:'S1-1',panel:[.762,.762],plaque:'W16-7pL',secondary:[.6096,.3048],mountMinimum:2.1336,gap:.018}
assert.deepEqual(mounts.dimensions,{panelM:.762,arrowWidthM:.6096,arrowHeightM:.3048,bottomM:2.1336})
const cleared=[]
for(let p of assemblies){
 const pos=p.proposed
 const faces=baseline.filter(f=>dist([f.tri[0][0],f.tri[0][2]],p.old)<.1)
 const data=faces.map(f=>f.tri).flat()
 const top=Math.max(...data.map(([x,y,z])=>y)),bottom=Math.min(...data.map(([x,y,z])=>y))
 assert.equal(faces.length,9)
 const base=height(...p.old)
 const [x,y,z]=faces[0].tri[0]
 const observed=heading(x-p.old[0],z-p.old[1])
 const approx=register(p.planPx)
 const crossward=(ref[0]-pos[0])*(-p.facing[1])+(ref[1]-pos[1])*p.facing[0]
 const m=clearance(pos)
 assert.equal(m.label,'W')
 const geometryClearance=bank(...pos)
 assert(geometryClearance.walk>.60&&geometryClearance.road>.58&&m.road>.31)
 assert(crossward>0)
 const [wx,wz,wh]=p.walkEdge,[rx,rz,rh]=p.roadEdge
 const post=mounts.posts.find(q=>dist(q.point,pos)<.001)
 assert(post)
 const [mx,mz,mh]=post.reference
 const bottomDesign=Math.max(height(mx,mz)+mh,height(...post.roadEdge),height(...pos))+design.mountMinimum
 const approxAboveSidewalk=bottomDesign-height(wx,wz)-wh
 const approxAboveRoad=bottomDesign-height(rx,rz)-rh
 assert(Math.min(approxAboveSidewalk,approxAboveRoad)>design.mountMinimum)
 assert(dist(observed,p.oldFacing)<.001)
 cleared.push({...p,geometryClearance,planEstimate:approx,planRaster:clearance(approx),inGameOffsetM:r(dist(approx,pos)),sourceOffsetM:r(dist(approx,p.old)),before:clearance(p.old),beforePacked:{triangles:faces.length,facing:observed,panelH:r(top-Math.min(...faces.slice(0,5).flatMap(f=>f.tri).map(a=>a[1]))),plaqueH:r((faces[5].tri[0][1]-bottom)*2),bottomOverBase:r(bottom-base)},after:m,modelBottomY:r(bottomDesign),estimatedBottomAboveWalk:r(approxAboveSidewalk),estimatedBottomAboveRoad:r(approxAboveRoad),downLeftPointsAcross:crossward>0})
}
const {world}=schoolFrame('wild'),[du,dv]=packet.registration.offsetUV
const interior=packet.context.filter(q=>q.type==='TRAFFIC_SIGN').map(q=>{
 const [u,vv]=q.point,uv=[u+du,vv+dv]
 const axis=packet.context.find(t=>t.id===7785).point[0]+du
 return {id:q.id,type:q.type,uv:v(uv),position:v(world(...uv)),deltaFromFlagU:r(uv[0]-axis),possibleFacing:v([Math.sin(.675),Math.cos(.675)]),confirmedLegend:false,confirmedOrientation:false}
})
const out={frame:'East and south in local map metres. Direction vectors point from the display face toward the oncoming player. Identical axes to scripts/schoolpath.mjs. Unity Z is negative south.',plan:{source:'https://www.amherstma.gov/DocumentCenter/View/4985#page=12',sha256:digest('.cache/farmroad/plans.pdf'),date:'2011-06-01',crop,reference:ref,referenceTangent:[east,south],interpretation:'Approximate station scale and 2025 crosswalk bounds. No measured as-built post coordinates. Do not use this frame for the parking median.'},design,signs:cleared,insideLoop:{sourceSha256:digest('src/wildwood-parking.json'),reprojectedTownPoints:interior,recommendation:'No verified school crossing panels inside the parking loop. Retain these separately as historical sign locations. No unverified art.'}}
console.log(JSON.stringify(out,null,2))
