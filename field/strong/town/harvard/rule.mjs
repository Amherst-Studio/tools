import site from './harvard.json' with {type:'json'}

// After graph/profile construction, before control() emits either signs,
// simulation or paint. A control authorizes the incoming leg, whose stored
// graph tangent points *out* from the stop. Filter by physical neighbour.
export function harvardApproaches(roads,survey,profile){
 const {road,way,throughRoad,throughWay,junction}=site
 const p=roads[road][2],held=new Map()
 const station=(path,[x,z])=>path.findIndex((a,j)=>j%2===0&&a===x&&path[j+1]===z)
 const J=station(p,junction),bad=()=>{throw Error('Review Harvard Avenue stop controls')}
 if(roads[road][0]!=='Harvard Avenue'||roads[throughRoad][0]!=='North Whitney Street'||
    survey.wayIds[road]!==way||survey.wayIds[throughRoad]!==throughWay||
    J<0||station(roads[throughRoad][2],junction)<0||profile[road][0]||profile[road][1]!==2)bad()
 for(const a of site.points){
   const j=station(p,a.point),s=a.inbound==='forward'?-1:1
   const rows=survey.points.filter(r=>r[0]===a.node),t=rows[0]?.[3]
   if(rows.length!==1||t.highway!=='stop'||t.stop!=='minor'||t.direction||
      rows[0].slice(1,3).join()!==a.point.join()||j<=0||j>=p.length-2||
      Math.sign(j-J)!==s||j+s*2!==station(p,a.incomingFrom)||j-s*2!==station(p,a.outgoingFrom))bad()
   held.set(a.node,{s,point:a.point})
 }
 if(held.size!==2)bad()
 return (n,l,kind,id,tag)=>{
   const a=held.get(id)
   if(!a)return true
   if(kind!==1||l.i!==road||n.p.join()!==a.point.join()||n.legs.length!==2||
      !n.legs.every(q=>q.i===road&&q.coming)||Math.abs(l.s)!==1||tag.direction||tag.stop!=='minor')bad()
   return l.s===a.s
 }
}
