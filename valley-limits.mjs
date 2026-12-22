// Export actual local-width road sections and driveway limits for the
// optional GIS fit. This runs after registration and before the world bake.
import {homeAt} from './house-sites.mjs'
import {loopSites} from './loop-sites.mjs'
import {returns} from './cherry-corners.mjs'
import map from './map-native.mjs'
import {edgeWidth} from './widths.mjs'
const roads=map.roads.filter(r=>r[1]>=0),lanes=[],aprons=[]
for(const id of [717,684,995,965,910]){
 const [,t,p]=roads[id]
 lanes.push(Array.from({length:p.length/2},(_,i)=>
    [p[2*i],p[2*i+1],edgeWidth(t,p,Math.max(2,2*i),i?1:0)/2]))
}
for(const h of [...homeAt.values(),...loopSites.values()]){
 const d=h.drive
 if(h.northern||!d||d.surface?.shared!==undefined)continue
 if(d.surface){aprons.push(d.surface.ring);continue}
 const [a,b,r]=d.line.at(-1)
 const line=d.edges??d.line.concat([[a,b+3.36,r]]).map(([u,v,w])=>[...h.world(u,v),Math.cos(h.yaw)*w,Math.sin(h.yaw)*w])
 const edge=s=>line.map(([x,z,u,v])=>[x+s*u,z+s*v])
 aprons.push([...edge(1),...edge(-1).reverse()])
}
console.log(JSON.stringify({lanes,aprons,corners:returns.map(c=>c.polygon)}))
