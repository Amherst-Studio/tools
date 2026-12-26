import lines from '../src/street-lines.json' with {type:'json'}
import drive from '../src/wildwood-drive-registration.json' with {type:'json'}
import wildwood from '../src/wildwood-registration.json' with {type:'json'}
import grantwood from '../src/grantwood-registration.json' with {type:'json'}
// Keep the raw OSM extract and the browser game separate. The same
// relocation must reach incident ways, route nodes, terrain, paint,
// foliage exclusion, minimap, anti-bump solver and scenery compiler.
import raw from '../src/map.json' with {type:'json'}
import fit from '../src/cherry-registration.json' with {type:'json'}
import chestnut from '../src/chestnut-registration.json' with {type:'json'}
import roadSurvey from '../src/road-survey.json' with {type:'json'}
import pleasant from '../src/pleasant-registration.json' with {type:'json'}
import pond from '../src/pine-registration.json' with {type:'json'}
const bends=new Map([chestnut,...pond].map(t=>[t.id??t.road,t.extra]))
const affected=new Set([drive.road,wildwood.road,709,2007,578,831,832,717,995,684,965,857,937,702,4853,723,2662,4854,979,871,1976,2961,4863,500,2528,975,992,506,651,777,2755,565,2529,691,697,2899,2926])
// The north lot junction and the south tip are shared.
// Keep both fixed and take the attached side drive with its inside node.
if(roadSurvey.wayIds[drive.road]!==drive.way)throw Error('Review Wildwood approach ID')
const attached=drive.steps[drive.tie.station-1].slice(0,2).join()
const spur=raw.roads[drive.tie.index]
if(spur[1]!==drive.tie.type||spur[2].slice(0,2).join()!==attached)throw Error('Review Wildwood side drive')
const drives=new Set([attached,'1.7,731.8','400.7,786.2','-61.8,-1043.9','-57.5,-1167.7'])
const steps=new Map([...drive.steps,...wildwood.steps,...fit.steps,...grantwood.steps,...pleasant.steps,...chestnut.steps,...pond.flatMap(t=>t.steps)].map(([x,z,u,v])=>[x+','+z,[u,v]]))
const hits=new Set(),updated=new Set(),driveTies=new Set()
let id=-1
const roads=raw.roads.map(row=>{
 const [name,type,pts]=row
 if(type>=0)id++
 let changed
 for(let i=0;i<pts.length;i+=2){
   const key=pts[i]+','+pts[i+1],move=steps.get(key)
   if(!move)continue
   if(type<0?type!==-1||!drives.has(key):!affected.has(id))throw Error('Review shared approach '+name)
   if(!changed)changed=[name,type,pts.slice()]
   changed[2][i]=move[0];changed[2][i+1]=move[1]
   hits.add(key);if(type<0)driveTies.add(key);else updated.add(id)
 }
 if(type>=0&&bends.has(id)){
    if(!changed)throw Error('Review curve anchors on '+id)
    const pts=[]
    for(let i=0;i<changed[2].length;i+=2){
       pts.push(changed[2][i],changed[2][i+1])
       for(const q of bends.get(id)[i/2]||[])pts.push(...q)
    }
    changed[2]=pts
 }
 return changed||row
})
if(hits.size!==steps.size||updated.size!==affected.size||driveTies.size!==drives.size)throw Error('Registration does not match source topology')
// Move tagged features with their node. This includes the marked
// crossings west of East Pleasant and east of Pine Hollow.
// Then every other street of Amherst moves onto the middle of its surveyed pavement (geo/out/widths/lines.py).
// STANDARD_WIDTHS=1 leaves them where they were, for comparison.
const middle=new Map(process.env.STANDARD_WIDTHS?[]:lines.steps.map(([x,z,u,v])=>[x+','+z,[u,v]]))
function centred(pts){
 let out
 for(let i=0;i<pts.length;i+=2){
   const q=middle.get(pts[i]+','+pts[i+1])
   if(q){out??=pts.slice();out[i]=q[0];out[i+1]=q[1]}
 }
 return out||pts
}
export function centredRoutes(routes){
 for(const r of routes.roads)r[2]=centred(r[2])
 for(const n of routes.nodes){const q=middle.get(n[0]+','+n[1]);if(q)[n[0],n[1]]=q}
 return routes
}
export const survey={...roadSurvey,points:roadSurvey.points.map(([id,x,z,tag])=>{
 const q=steps.get(x+','+z)??[x,z]
 return [id,...(middle.get(q.join())??q),tag]})}
export default {...raw,roads:roads.map(r=>{const p=centred(r[2]);return p===r[2]?r:[r[0],r[1],p]})}
