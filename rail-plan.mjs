// The station axis follows the street's node order. The lower side of
// each aligned aerial is the right lane in that direction. Signed metres
// from the intersection, estimated from MassGIS spring 2025 imagery.
// Each approach contains the X station, outer bars and near stop line.
import survey from '../src/rail.json' with {type:'json'}
import {line} from './road-samples.mjs'
import {edgeWidth} from './widths.mjs'
import map from './map-native.mjs'
const markings={
  486:[[-55.6,[-62.9,-48],-17.5],[56.5,[49.1,64],16]],
  729:[[null,[],-4],[65.4,[50.4,80.1],4.4]],
  905:[[-44.5,[-46.9,-42.1],-9.1],[45.1,[42.8,47.5],9.5]],
  473:[[-29,[-36.7,-21.5],-6],[30.3,[22.6,37.7],7.8]],
  529:[[-31.5,[-39,-24],-9.1],[31.4,[24.4,39.5],9.1]],
  2851:[[-32.6,[-39.3],-9.2],[31.5,[24.4,39.5],9.1]]
}
export const track=line(survey.track),sidings=survey.sidings.map(line)
const roads=map.roads.filter(q=>q[1]>=0)
export const gates=survey.crossings.map(h=>{
 const {x,z,name,road:id}=h,[n,t,p]=roads[id]
 const route=line(p),center=route.locate(x,z),rail=track.locate(x,z)
 if(name!==n||center.d>.01||rail.d>.01)throw Error('Check rail site '+name)
 const a=track.at(rail.s-2),b=track.at(rail.s+2)
 const k=route.parts.findIndex(l=>l.s+l.d>=center.s)
 const {s,u,v,d}=route.parts[k]
 const half=edgeWidth(t,p,2*(k+1),(center.s-s)/d)/2
 const dx=b[0]-a[0],dz=b[1]-a[1],skew=(u*dx+v*dz)/(u*dz-v*dx)
 return {...h,route,skew,half,t:center.s,station:rail.s,marks:markings[id]}
})
export function railPaint(id,onRoad,gaps,stripe){
 const h=gates.find(g=>g.road===id)
 if(!h||h.deck)return
 const short=h.road===905
 for(const cuts of gaps){
   const d=1.68*Math.hypot(1,h.skew)+h.half*Math.abs(h.skew)
   cuts.push([h.t-d,h.t+d])
 }
 for(const [i,[x,ends,stop]]of (h.marks||[]).entries()){
    const direction=i?-1:1,axis=Math.min(h.half-.3,3.48)/2
    const pt=(s,j=0)=>onRoad(h.t+s,direction*(axis+j))[0]
    for(const t of [...ends,stop])stripe(pt(t,-axis+.12),pt(t,axis-.03),t===stop?.32:.232)
    if(!x)continue
    const arm=short?1.49:2.67,r=Math.min(.98,axis-.28)
    const local=(a,b)=>pt(x+a*direction,b)
    for(let i of [-1,1])stripe(local(-arm,r*i),local(arm,-r*i),.286)
    // The two R's face the approaching driver.
    for(let i of [-1,1]){
      const path=[[0,-.44],[0,.44],[.335,.44],[.449,.321],[.434,.145],[.339,.014],[0,.014]]
      const point=([u,v])=>local(v,i*(r-.096)+u-.224)
      for(let j=1;j<path.length;j++)stripe(point(path[j-1]),point(path[j]),.122)
      stripe(point([.205,.01]),point([.464,-.44]),.132)
    }
 }
}
