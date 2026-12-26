import westDrive from '../src/wildwood-drive-registration.json' with {type:'json'}
import grantwood from '../src/grantwood-registration.json' with {type:'json'}
import {profiles} from './triangle-plan.mjs'
// Municipal pavement inventory -> widths at OSM centerline vertices.
// Distances are in local meters. Never use a town-wide street name alone:
// several other towns in the pack have their own Chestnut and State streets.
import village from '../src/village-plan.json' with {type:'json'}
import registration from '../src/cherry-registration.json' with {type:'json'}
import records from '../src/town-records.json' with {type:'json'}
import map from './map-native.mjs'
import survey from '../src/road-survey.json' with {type:'json'}
import {clamp,roadWidth,mix} from '../src/geo.js'
const suffix={STREET:'ST',ROAD:'RD',LANE:'LN',AVENUE:'AVE',DRIVE:'DR',CIRCLE:'CIR',PLACE:'PL',COURT:'CT',TERRACE:'TER'}
export const canonical=n=>n.toUpperCase().replace(/\bMOUNT\b/,'MT').replace('PUFFER CIRCLE','PUFFERS CIRCLE').replace(/[.']/g,'').replace(/\w+$/,s=>suffix[s]||s)
const lookup=new Map()
for(const [id,n,w,,lanes,p] of records.widths){
 const key=canonical(n)
 if(!lookup.has(key))lookup.set(key,[])
 for(let j=2;j<p.length;j+=2){
   const x=p[j-2],z=p[j-1],a=p[j]-x,b=p[j+1]-z,d=Math.hypot(a,b)
   if(d>.1)lookup.get(key).push({id,x,z,u:a/d,v:b/d,d,w,lanes})
 }
}
const cherry=records.widths.filter(x=>x[1]==='CHERRY LN')
if(cherry.length!==3||cherry.some(a=>a[2]!==24||a[4]!==2))throw new Error('Review Cherry Lane street widths')
export const cherryWidth=cherry[0][2]*.3048
export const roadProfiles=new Map(), evidence=[]
const roads=map.roads.filter(r=>r[1]>=0)
function find(x,z,u,v,parts){
 let best=Infinity,choice
 for(const part of parts){
   const dx=x-part.x,dz=z-part.z
   if(Math.abs(dx)>part.d+7||Math.abs(dz)>part.d+7)continue
   const align=Math.abs(u*part.u+v*part.v)
   if(align<.86)continue
   const s=clamp(dx*part.u+dz*part.v,0,part.d)
   const d2=(dx-part.u*s)**2+(dz-part.v*s)**2
   if(d2>36)continue
   const score=d2+22*(1-align)
   if(score<best){best=score;choice=part}
 }
 return choice
}
for(let [id,[name,t,p]] of roads.entries()){
 if(!name||t<1)continue
 // High St record 683 begins at the bend on OSM way 857. Limit the
 // alias to this way and this single contiguous municipal section.
 const parts=id===857?[...lookup.get('CHESTNUT ST'),...lookup.get('HIGH ST').filter(v=>v.id===683)]:lookup.get(canonical(name))
 if(!parts)continue
 const tags=survey.tags[survey.wayIds[id]]||{}
 const merged=tags.oneway==='yes'||tags.oneway==='-1'
 if(tags.junction==='roundabout'||merged&&!['State Street','North Prospect Street','South Prospect Street','Boltwood Avenue','Hallock Street','Seelye Street'].includes(name))continue
 // A single survey section may describe both carriageways, parking or a
 // widened turn bay. Exclude ambiguous narrow and divided sections.
 const matches=[],dist=[0],fallback=roadWidth(t)
 let length=0,supported=0
 for(let i=2;i<p.length;i+=2){
   const x=p[i-2],z=p[i-1],dx=p[i]-x,dz=p[i+1]-z,d=Math.hypot(dx,dz)
   const k=Math.max(1,Math.ceil(d/5))
   for(let j=0;j<k&&d>.001;j++){
     const a=(j+.5)/k
     const row=find(x+a*dx,z+a*dz,dx/d,dz/d,parts)
     if(!row||row.w<16||row.w*.3048<Math.max(4.85,(+tags.lanes||2)*2.47))continue
     if(merged&&row.w>30)continue
     matches.push([length+a*d,row.w*.3048,row.id,d/k])
     supported+=d/k
   }
   dist.push(length+=d)
 }
 // The inventory skips the university frontage between FIDs 342 and 320.
 // These two contiguous OSM ways end at the surveyed Olympia Drive junction.
 const campus=name==='East Pleasant Street'&&[2508,943].includes(id)
 if(!campus&&(!matches.length||supported<length*.45))continue
 const loop=name==='Cherry Lane'
 // Blend the approach on either side of a survey seam. Preserve the source
 // width away from seams and return to the class width over unmapped spans.
 const profile=dist.map((s,i)=>{
   if(loop)return cherryWidth
   if(campus){
     const z=p[2*i+1]
     if(z<=-529.58)return (31+clamp((z+943.04)/413.46))*.3048
   }
   let weights=0,total=0,nearest=Infinity
   for(let [at,w,,ds] of matches){
     const delta=Math.abs(at-s)
     nearest=Math.min(nearest,delta)
     if(delta>=24)continue
     let f=ds*(24-delta)
     weights+=f;total+=w*f
   }
   return weights?mix(total/weights,fallback,clamp((nearest-11)/13)):fallback
 })
 // Resolve the width of the circular head on Weaver and the taper
 // along Emily with both photogrammetric edges. A single PCI width
 // misses both transitions. Keep the raw match IDs for road condition.
 const edgeProfile=registration.profiles[id]
 if(edgeProfile){
    if(edgeProfile.length!==profile.length)throw Error('Pavement station count '+name)
    profile.splice(0,profile.length,...edgeProfile)
 }
 // Share a cross-section at unsplit nodes on adjacent ways of the same road.
 roadProfiles.set(p,profile)
 evidence.push({id,name,t,p,length,supported,matches,profile,dist,campus,loop})
}
const endpoints=new Map()
for(const {p,profile,name} of evidence)for(const k of [0,profile.length-1]){
 const key=name+'|'+p[2*k]+'|'+p[2*k+1]
 if(!endpoints.has(key))endpoints.set(key,[])
 endpoints.get(key).push([profile,k])
}
for(const pair of endpoints.values())if(pair.length===2){
 const [[a,i],[b,j]]=pair
 a[i]=b[j]=(a[i]+b[j])/2
}
for(const {profile,dist} of evidence){
 for(let k=1;k<profile.length-1;k++){
    let max=(dist[k]-dist[k-1])*.18
    profile[k]=clamp(profile[k],profile[k-1]-max,profile[k-1]+max)
 }
 for(let k=profile.length-2;k>0;k--){
    let max=(dist[k+1]-dist[k])*.18
    profile[k]=clamp(profile[k],profile[k+1]-max,profile[k+1]+max)
 }
 for(let i=0;i<profile.length;i++)profile[i]=Math.round(profile[i]*10000)/10000
}
// AMH.802, four internal drives. Widths estimated from the 2025 ortho,
// separate from the municipal pavement measurements in evidence[].
export const cemeteryDrives=new Map()
for(const [id,x,z,w] of [[578,66,-2067.2,3.35],[831,61,-2030.8,3.35],[832,77,-2136.3,3.35],[1978,168.4,-2121.4,2.45]]){
 const [,t,p]=roads[id]
 const [, ,a,b]=grantwood.steps.find(([u,v])=>u===x&&v===z)??[x,z,x,z]
 if(t!==0||p[0]!==a||p[1]!==b)throw Error('Recheck cemetery alignments')
 cemeteryDrives.set(id,w)
 roadProfiles.set(p,Array(p.length/2).fill(w))
}
// Access lanes use a separate inventory. These observations come from
// driveway and parking geometry and are excluded from PCI street totals.
export const villageDrives=new Map()
for(const [id,osm,profile] of village.profiles){
 const [,t,p]=roads[id]
 if(t!==0||survey.wayIds[id]!==osm||p.length!==profile.length*2||
    !profile.every(v=>v>=2.6&&v<=5.7))throw Error('Access profile '+id)
 villageDrives.set(id,profile)
 roadProfiles.set(p,profile)
}
export const rotaryWidths=new Map()
for(const [id,osm,values] of profiles){
 const p=roads[id][2]
 const row=Array.isArray(values)?values:Array(p.length/2).fill(values)
 if(survey.wayIds[id]!==osm||row.length*2!==p.length||roadProfiles.has(p))throw Error('Review roundabout way '+id)
 roadProfiles.set(p,row)
 rotaryWidths.set(id,row)
}
// 2009 curb-to-curb sections on the UMass approach. Keep the older
// aerial series separate from town PCI measurements.
import campusRoad from '../src/commonwealth.json' with {type:'json'}
export const commonwealth=new Map()
for(const [id,way,values] of campusRoad.routes){
 const [name,type,p]=roads[id]
 if(name!=='Commonwealth Avenue'||type!==3||survey.wayIds[id]!==way||
    p.length!==values.length*2||roadProfiles.has(p))throw Error('Review campus road '+id)
 roadProfiles.set(p,values)
 commonwealth.set(id,values)
}
import quad from '../src/quad-ground.json' with {type:'json'}
export const collegeWidths=new Map()
for(const [id,way,values] of quad.profiles){
 const [name,type,p]=roads[id]
 if(survey.wayIds[id]!==way||!['Quadrangle','Johnson Chapel Road','Mead Drive','Barrett Hill Road'].includes(name)||
   p.length!==2*values.length||roadProfiles.has(p))throw Error('Review College Row road '+id)
 roadProfiles.set(p,values)
 collegeWidths.set(id,values)
}
// MassDOT 606229, sheet 12. Ten-foot travel lanes with five-foot cycle
// lanes taper into the narrow service drive past the school crossing.
// The 28 ft table opening follows the 2025 rails and design ramp offsets.
// Return to 30 ft at z322.9, where the 2009 and 2015 edge spans agree.
for(const [id,osm,values]of [[809,9058438,[9.144,9.144,9.144]],[808,9058435,westDrive.fullWidthM]]){
 const [,t,p]=roads[id]
 if(t!==0||p.length!==values.length*2||survey.wayIds[id]!==osm||roadProfiles.has(p))throw Error('Review Wildwood drive')
 roadProfiles.set(p,values)
}
// The real pavement of every other street: the town's 2009 survey, else the state's road list (geo/out/widths/profiles.py).
// Places fitted by hand above keep their own edges. STANDARD_WIDTHS=1 builds with the old class widths, for comparison.
import libraryCrossings from '../src/library-crossings.json' with {type:'json'}
import streets from '../src/street-widths.json' with {type:'json'}
export const fittedByHand=new Set([...Object.keys(registration.profiles).map(Number),...evidence.filter(e=>e.loop).map(e=>e.id),565,871,2529,477,4863,
 553,473,963, // Harvard Avenue at Whitney and Whitney at Main, stop lines set from the 2025 ortho
 923,637,600,4879, // Amity and Pleasant Street signal, stop lines set from the 2025 ortho
 ...roads.flatMap(([,t,p],i)=>t>0&&libraryCrossings.some(q=>p.some((x,k)=>k%2===0&&Math.hypot(x-q.anchor[0],p[k+1]-q.anchor[1])<.1))?[i]:[])])
for(const [id,osm,,values] of process.env.STANDARD_WIDTHS?[]:streets.streets){
 const p=roads[id][2],own=roadProfiles.get(p)
 if(survey.wayIds[id]!==osm||values.length*2!==p.length)throw Error('Review street width '+id)
 if(own&&!evidence.some(e=>e.p===p)||fittedByHand.has(id))continue
 if(own)own.splice(0,own.length,...values);else roadProfiles.set(p,values)
}
export const width=(t,name,p)=>roadProfiles.get(p)||roadWidth(t)
export function edgeWidth(t,p,k,ratio=.5){
 const a=roadProfiles.get(p)
 return a?mix(a[k/2-1],a[k/2],ratio):roadWidth(t)
}
export const lineWidth=(line,q)=>{
 if(!roadProfiles.has(line.path))return roadWidth(line.t)
 const len=Math.hypot(line.b.x-line.a.x,line.b.z-line.a.z)
 return edgeWidth(line.t,line.path,line.k,len>0?clamp(Math.hypot(q.x-line.a.x,q.z-line.a.z)/len):0)
}
