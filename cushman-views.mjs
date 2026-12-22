// Park a repeatable eye-level camera on the actual road by a nearby house.
// Street shots look ahead the way a car would. Front views look into the lot.
import {homeAt} from './house-sites.mjs'
import {height} from './graded-height.mjs'
import map from './map-native.mjs'
import {line} from './road-samples.mjs'
import {writeFileSync as write} from 'node:fs'
const rows=[],list=[]
const homes=[...homeAt.values()].filter(h=>h.infill)
const q=r=>+r.toFixed(3)
for(const [name,road]of Object.entries({
 bridge:'Bridge Street',henry:'Henry Street',grant:'Grantwood Drive',harlow:'Harlow Drive',
 wild:'Wildwood Lane',farms:'Van Meter Drive',berry:'Blackberry Lane',maple:'Maplewood Drive',
 strong:'Strong Street',pine:'Pine Street',hills:'Hills Road',red:'Red Gate Lane',summer:'Summer Street',
 cottage:'Cottage Street',emily:'Emily Lane',mill:'Mill Street',hitch:'Hitching Post Road',morgan:'Morgan Circle'
})){
 const nearby=homes.filter(h=>h.road===road&&h.styleId)
 const ways=map.roads.filter(([n,t])=>t>=1&&n===road).map(([,t,p])=>line(p))
 const options=[]
 for(let h of nearby){
    const r=ways.map(o=>({o,...o.locate(h.x,h.z)})).sort((a,b)=>a.d-b.d)[0]
    const {s,d,o}=r
    const count=nearby.filter(other=>Math.hypot(h.x-other.x,h.z-other.z)<78).length
    const [l,t,u,b,axis,mid,peak]=h.parts[0]
    const y=h.base+peak*.435
    const aim=h.world((l+u)/2,(t+b)/2)
    const face=s+Math.sign(o.s/2-s)*Math.min(8.1,d*.35)
    const [x,z]=o.at(Math.max(.4,Math.min(o.s-.4,face)))
    const dist=Math.hypot(x-h.x,z-h.z)
    const fov=Math.min(57,Math.max(34,2*Math.atan(Math.max(13.1,peak*1.62,Math.max(u-l,b-t)*.87)/(2*dist))*180/Math.PI))
    const score=(h.joint?2:0)+Math.min(4,h.parts.length)+peak*.5+count*.24-Math.abs(dist-21)*.25
    const target=y-height(...aim)
    options.push({h,r,score,count,face:[x,z,...aim,1.79,fov,target]})
 }
 options.sort((a,b)=>b.score-a.score)
 const add=(key,h,coords)=>{
   rows.push([key,...coords.map(q)].join(','))
   list.push({key,road,record:h.record,index:homes.indexOf(h),x:h.x,z:h.z,joint:!!h.joint})
 }
 // Hold the original control view even with the new site at the bend.
 const {h,face}=name==='henry'?options.find(o=>o.h.record==='117195_907490'):options[0]
 add(name,h,face)
 if(!['grant','harlow','wild','henry','bridge','berry','cottage','summer','hitch','red','morgan','hills'].includes(name))continue
 const view=options.filter(q=>q.r.o.s>67).sort((a,b)=>b.count-a.count)[0]
 if(!view)continue
 const {r}=view
 const sign=r.s>r.o.s*.5?1:-1
 const p=r.o.at(r.s-30*sign,sign*1.5)
 const dest=r.o.at(r.s,sign*1.5)
 add(name+'Drive',view.h,[...p,...dest,2.63,52,.74])
}
// Same controls for the sharp Henry Street bend that failed the porch test.
const bend=homes.find(h=>h.record==='117115_907593')
for(const [key,...pose]of [['roadbend',693,-2689,665,-2720,2.48,54,1.2],['bend',678.44,-2718.92,664.6,-2712,2,60,3.4]]){
 rows.push([key,...pose].join(','))
 list.push({key,road:bend.road,record:bend.record,index:homes.indexOf(bend),x:bend.x,z:bend.z,joint:!!bend.joint})
}
write('scripts/cushman-views.csv',rows.join('\n')+'\n')
write('output/cushman-study/views.json',JSON.stringify(list,null,2)+'\n')
