// Main is the through road. Only approaching Whitney traffic stops.
import fit from './stops.json' with {type:'json'}
import cross from './crossings.json' with {type:'json'}
// Both inbound lines protect both walks. Half-lengths include the
// approach from either curb in the fitted local rail frames, in metres.
export function crossingHolds(bars){
 return fit.approaches.map(({node,road})=>{
  const found=bars.filter(r=>r[9]===node)
  if(found.length!==1||found[0][5]!==1||found[0][8]!==road)throw Error('Review crossing '+node)
  return [node,[...cross.north.axis,8.98,1.39],[...cross.south.axis,6.92,1.38]]
 })
}
const dot=([x,z],[u,v])=>x*u+z*v
const delta=([x,z],[a,b])=>[x-a,z-b]
const add=([x,z],[u,v],t)=>[x+t*u,z+t*v]
const right=([x,z])=>[-z,x]
const unit=p=>p.map(x=>x/Math.hypot(...p))
const station=(path,[x,z])=>path.findIndex((u,j)=>!(j%2)&&u===x&&path[j+1]===z)
export const isJunctionStop=id=>fit.approaches.some(q=>q.node===id)

export function junctionBlade(p,sign){
 if(p[0]!==fit.junction[0]||p[1]!==fit.junction[1])return
 const {former,position,names}=fit.blade
 if(!sign||sign[6]!==names[0]||sign[7]!==names[1]||Math.hypot(...delta(sign,former))>.0001)
   throw Error('Review Whitney at Main street names')
 ;[sign[0],sign[1]]=position
}

export function junctionStop(id,roads,survey,profile,graphic){
 const record=fit.approaches.find(q=>q.node===id)
 if(!record)return null
 const {through,throughWay,junction,stroke}=fit
 const {road,way,origin,source,post,orthoCenter,southFit,dzDx,length}=record
 const [name,type,path]=roads[road],j=station(path,source),k=station(path,origin),n=station(path,junction)
 const [one,lanes,,widths]=profile[road]
 const rows=survey.points.filter(q=>q[0]===id),tag=rows[0]?.[3]
 if(name!==record.name||type!==2||roads[through][0]!=='Main Street'||
    one!==0||lanes!==2||survey.wayIds[road]!==way||survey.wayIds[through]!==throughWay||
    !widths||widths.length!==path.length/2||!widths.every(w=>w===6.4008)||
    j<=0||k<0||n<0||Math.abs(j-k)!==2||(n-j)*(j-k)<=0||station(roads[through][2],junction)<0||
    rows.length!==1||rows[0][1]!==source[0]||rows[0][2]!==source[1]||tag.highway!=='stop'||
    tag.stop!=='minor'||tag.direction)throw Error('Review Whitney at Main approach '+id)
 const dir=unit(delta(source,origin)),side=right(dir),half=widths[j/2]/2
 // Follow WorldData.RightLane at constant width. Preserve the stripe's
 // measured angle and fit the span within the travel lane on both arms.
 const lane=Math.min(1.77,half*.44)
 const distance=(orthoCenter[1]+southFit-origin[1]-side[1]*lane)/dir[1]
 const p=add(origin,dir,distance),center=add(p,side,lane)
 const across=unit([1,dzDx]),normal=right(across)
 const relative=delta(post,p),reach=dot(relative,side),span=dot(relative,dir)
 if(distance<=0||distance>=Math.hypot(...delta(source,origin))||
    Math.abs(center[0]-orthoCenter[0])>1.25||reach<half+.18||Math.abs(span)>1.6)
    throw Error('Review Whitney sign placement '+id)
 const point=(a,b)=>add(add(center,across,a*length/2),normal,b*stroke/2)
 const polygon=[point(-1,-1),point(1,-1),point(1,1),point(-1,1)]
 for(const q of polygon){
   const x=dot(delta(q,p),side)
   if(x<=.22||x>=2.62||(dir[1]>0?q[1]>=1572:q[1]<=1590.6))
     throw Error('Whitney stripe outside clear lane '+id)
 }
 graphic(polygon,0)
 return [...p,...dir,half,1,0,0,road,id,span,0,reach]
}
