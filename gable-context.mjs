// Supply actual lane envelopes, driveway mouths and sidewalk surfaces to
// the municipal geometry join. Run before gable-yards.py, offline only.
import streets from './streetscape.mjs'
import {writeFileSync as write,mkdirSync} from 'node:fs'
import {homeAt} from './house-sites.mjs'
import {houseMesh} from './hillside.mjs'
import {Model} from '../src/models.js'
import map from './map-native.mjs'
import {edgeWidth} from './widths.mjs'
import {pinePoles} from './pine-fronts.mjs'
import {schoolPoles} from './chestnut-fronts.mjs'
import lane from '../src/lane-fronts.json' with {type:'json'}
const pavement=[],walks=[],footprints=[],streetside=[],sites={},parking=[]
const close=(x,z)=>x>=-1510&&x<=1230&&z>=-3360&&z<=1150
for(const {mesh:m,instances}of streets.values()){
 for(const [id,u,,v] of instances)if(id>=44&&close(u,v))parking.push([u,v])
 for(let j=0;j<m.col.length;j+=9){
   if(!close(m.pos[j],m.pos[j+2]))continue
   const slot=m.col[j]
   if(![-28,-17,-6,-18,-2,-3,-27].includes(slot))continue
   const points=[0,3,6].map(a=>[m.pos[j+a],m.pos[j+a+2]])
   ;([-2,-3,-27].includes(slot)?pavement:walks).push(points)
 }
}
for(const [,t,p]of map.roads){
 if(t<0)continue
 for(let j=2;j<p.length;j+=2){
   const x=p[j-2],z=p[j-1],u=p[j],v=p[j+1]
   if(!close(x,z)&&!close(u,v))continue
   streetside.push([x,z,u,v,Math.max(edgeWidth(t,p,j,0),edgeWidth(t,p,j,1))*.5])
 }
}
for(const h of homeAt.values()){
 const boxes=h.parts.map(([l,t,r,b])=>[[l,t],[l,b],[r,b],[r,t]].map(p=>h.world(...p)))
 footprints.push(...boxes)
 if(!h.infill)continue
 const {entry:e}=houseMesh(new Model(),h,[])
 sites[h.record]={...e,start:h.world(e.u,e.d+e.depth),origin:[h.x,h.z],yaw:h.yaw,near:h.near,boxes}
}
const poles=[...schoolPoles,...pinePoles,...lane.hardware].map(p=>p.slice(2,4))
console.log({road:streetside.length,walk:walks.length,drives:pavement.length})
mkdirSync('.cache/gables',{recursive:true})
write('.cache/gables/edges.json',JSON.stringify({poles,parking,sites,streetside,walks,pavement,footprints},(key,v)=>typeof v==='number'?+v.toFixed(4):v))
