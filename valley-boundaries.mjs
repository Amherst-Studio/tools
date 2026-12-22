// Coordinates and road widths used by the native scene. Includes the
// west-facing aprons on East Pleasant opposite the Cherry Lane junction.
import {returns} from './cherry-corners.mjs'
import map from './map-native.mjs'
import {edgeWidth} from './widths.mjs'
const roads=map.roads.filter(r=>r[1]>=0),lanes=[]
for(const id of [717,684,995,965,910,565,2529]){
 const [name,t,p]=roads[id]
 if(!['East Pleasant Street','Sheerman Lane','Cherry Lane','Emily Lane','Weaver Circle'].includes(name))throw Error(name)
 lanes.push(Array.from({length:p.length/2},(_,i)=>
    [p[2*i],p[2*i+1],edgeWidth(t,p,Math.max(2,2*i),i?1:0)/2]))
}
console.log(JSON.stringify({lanes,corners:returns.map(c=>c.polygon)}))
