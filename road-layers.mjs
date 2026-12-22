import layers from '../src/road-layers.json' with {type:'json'}
import map,{survey} from './map-native.mjs'
// The two long buried dead ends terminate below a hillside. A short
// covered driveway still needs a driveable surface at its entrance.
export const buried=new Set()
for(const [id,[name,type,p]] of map.roads.filter(row=>row[1]>=0).entries()){
 const layer=layers.ways[survey.wayIds[id]]
 if(!layer||layer.tunnel!=='yes'||!(+layer.layer<0))continue
 if(type!==0||p.length!==4)throw Error('Review changed tunnel '+id)
 if(Math.hypot(p[2]-p[0],p[3]-p[1])>24)buried.add(id)
}
if(buried.size!==2)throw Error('Review underground links')
