// Only two incoming controls on Harvard. Their direction follows the
// physical approach either side of Whitney, not a new one-way rule.
import fit from './stops.json' with {type:'json'}
const dot=([x,z],[u,v])=>x*u+z*v
const delta=([x,z],[a,b])=>[x-a,z-b]
const add=([x,z],[u,v],t)=>[x+t*u,z+t*v]
const right=([x,z])=>[-z,x]
const unit=p=>p.map(x=>x/Math.hypot(...p))
const station=(path,[x,z])=>path.findIndex((u,j)=>!(j%2)&&u===x&&path[j+1]===z)

export const isWhitneyStop=id=>fit.approaches.some(q=>q.node===id)

export function whitneyStop(id,roads,survey,profile,graphic){
 const record=fit.approaches.find(q=>q.node===id)
 if(!record)return null
 const {road,way,through,throughWay,junction,stroke}=fit
 const {origin,source,post,orthoCenter,dxDz,length}=record
 const [name,type,path]=roads[road],j=station(path,source),k=station(path,origin),n=station(path,junction)
 const [one,lanes,,widths]=profile[road]
 const rows=survey.points.filter(q=>q[0]===id),tag=rows[0]?.[3]
 if(name!=='Harvard Avenue'||type!==1||roads[through][0]!=='North Whitney Street'||
    one!==0||lanes!==2||survey.wayIds[road]!==way||survey.wayIds[through]!==throughWay||
    !widths||widths.length!==path.length/2||!widths.every(w=>w===6.096)||
    j<=0||k<0||n<0||Math.abs(j-k)!==2||(n-j)*(j-k)<=0||station(roads[through][2],junction)<0||
    rows.length!==1||rows[0][1]!==source[0]||rows[0][2]!==source[1]||tag.highway!=='stop'||
    tag.stop!=='minor'||tag.direction)throw Error('Review Harvard approach '+id)
 const dir=unit(delta(source,origin)),side=right(dir),half=widths[j/2]/2
 // WorldData.RightLane for an ordinary two-lane road at constant width.
 // Keep the east station of the visible stripe. Its north/south position
 // is fitted to the native travel lane, leaving real road geometry intact.
 const lane=Math.min(1.77,half*.44)
 const distance=(orthoCenter[0]-origin[0]-side[0]*lane)/dir[0]
 const p=add(origin,dir,distance),center=add(p,side,lane)
 const across=unit([dxDz,1]),normal=right(across)
 const relative=delta(post,p),reach=dot(relative,side),span=dot(relative,dir)
 if(distance<=0||distance>=Math.hypot(...delta(source,origin))||
    Math.abs(center[1]-orthoCenter[1])>1.75||reach<half+.18||Math.abs(span)>1.6)
    throw Error('Review Harvard stop placement '+id)
 const point=(a,b)=>add(add(center,across,a*length/2),normal,b*stroke/2)
 const polygon=[point(-1,-1),point(1,-1),point(1,1),point(-1,1)]
 for(const q of polygon){
   const x=dot(delta(q,p),side)
   if(x<=0||x>=half-.15)throw Error('Harvard stripe crossed a lane boundary '+id)
 }
 graphic(polygon,0)
 return [...p,...dir,half,1,0,0,road,id,span,0,reach]
}
