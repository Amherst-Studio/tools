// Fitted driveway polygons and guide curves for vehicles and door walks.
// Geometry is clipped from Amherst's 2009 landbase in loopfront.py.
import {guide4571,grain4571} from './field/east/house.mjs'
import home from '../src/cherry-home.json' with {type:'json'}
import survey from '../src/loopfront.json' with {type:'json'}
import {prepareSurface,driveGap} from './frontage-surfaces.mjs'
import data from '../src/loop-roofs.json' with {type:'json'}
import {plot,curbGap} from './house-sites.mjs'
import {clamp,mix} from '../src/geo.js'
const paths={
 586.6:[[599.6,-1080],[602.4,-1087.9],[609.6,-1101],[611.2,-1104]],
 609.9:[[610.8,-1123],[617.9,-1113.5],[619.3,-1103.4],[619.4,-1099]],
 616.1:[[631,-1041.5],[635.3,-1042.6],[639.1,-1056.2],[644,-1063.4],[648.5,-1064.6]],
 651.4:[[636.8,-1135.2],[635.8,-1130.3],[635.5,-1123.5],[636.1,-1116.4],[642.4,-1103],[646,-1094.6],[649.7,-1088.3]],
 662:[[672.8,-1020.8],[675.4,-1027.5],[678.1,-1039]],
 687.9:[[682.1,-1123],[681.5,-1116],[681.7,-1108.4]],
 705.4:[[697.1,-1024.3],[694.75,-1033],[693.6,-1040.9]],
 723.7:[[715.7,-1121.9],[718.1,-1114.1],[717.6,-1106.3],[715.9,-1100],[709,-1095.4]],
 742.5:[[730,-1076.7],[716.6,-1076.5]]
}
export {driveGap}
// Extend 1077 to the town's measured cross edge. Preserve the original
// worldLine as the texture and joint reference over the existing pavement.
function apron(h,source){
 const fit=home.garageFit
 if(h.record!==fit.record)return source
 const [x,z,yaw]=fit.anchor,[u,v]=fit.apronEnd
 const t=[x+u*Math.cos(yaw)-v*Math.sin(yaw),z+u*Math.sin(yaw)+v*Math.cos(yaw)]
 const [a,b,c,d,...rest]=source.ring
 if(source.id!==fit.driveway||a[0]!==668.3865||d[0]!==673.2892)throw Error('Recheck driveway 1077')
 const tie=[[d,c,t],[c,b,t],[b,a,t]]
 return {...source,grain:prepareSurface(source),ring:[a,t,d,...rest],triangles:[...source.triangles,...tie]}
}
function makeDrive(h){
 const surface=apron(h,survey[h.x]),{u,v,width,side}=surface,wing=h.parts[1]
 for(const shape of [surface,surface.walk].filter(Boolean)){
   prepareSurface(shape)
 }
 if(h.townStructure===4571)surface.grain=grain4571()
 const wall=h.townStructure===4571?guide4571:d=>side===3?h.world(-v-d,u):h.world(u,v+d)
 let path=[wall(-.18),wall(2.51),...paths[h.x]]
 for(let k=0;k<3;k++){
  const smooth=[path[0]]
  for(let i=1;i<path.length;i++)for(let t of [.25,.75])smooth.push(path[i].map((n,j)=>mix(path[i-1][j],n,t)))
  path=[...smooth,path.at(-1)]
 }
 const lengths=[0]
 for(let i=1;i<path.length;i++)lengths.push(lengths.at(-1)+Math.hypot(...path[i].map((n,j)=>n-path[i-1][j])))
 const line=[],worldLine=[]
 for(let j=0;j<=32;j++){
   const d=lengths.at(-1)*j/32
   let i=lengths.findIndex(l=>l>=d)
   i=Math.max(1,i)
   const p=path[i].map((n,k)=>mix(path[i-1][k],n,(d-lengths[i-1])/(lengths[i]-lengths[i-1])))
   const gap=curbGap(...p)
   const widthAt=width/2+.16-Math.min(.82,d*.072)+.95*(1-clamp(gap/4.4))**2
   line.push([...h.local(...p),widthAt])
   worldLine.push([...p,widthAt])
 }
 const edges=worldLine.map(([x,z,r],i)=>{
   const a=worldLine[Math.max(i-1,0)],b=worldLine[Math.min(i+1,32)]
   const angle=Math.atan2(b[0]-a[0],b[1]-a[1])
   return [x,z,r*Math.cos(angle),-r*Math.sin(angle)]
 })
 let k=edges.findIndex(([x,z])=>curbGap(x,z)<3.25)
 if(k<0||curbGap(...edges.at(-1))>-.5)throw Error('Drive misses curb '+h.x)
 let mail
 for(;k>0;k--){
  let [x,z,a,b]=edges[k],s=(u>0?-1:1)*(1+1.06/line[k][2])
  for(let extra=0;extra<1.9;extra+=.21){
    const u=x+a*(s+Math.sign(s)*extra/line[k][2]),v=z+b*(s+Math.sign(s)*extra/line[k][2])
    if(curbGap(u,v)>1.35&&driveGap(surface,u,v)>.88){mail=h.local(u,v);break}
  }
  if(mail)break
 }
 if(!mail)throw Error('Mailbox '+h.x)
 return {wing,u,v,width,line,mail,edges,worldLine,side,surface,gap:(x,z)=>driveGap(surface,x,z)}
}
export const loopSites=new Map(),loopCells=new Set()
for(const [i,record] of data.homes.entries()){
 const h=plot({...record,id:80+i,loop:true,hip:record.x===616.1})
 h.drive=makeDrive(h)
 loopSites.set([h.x,h.z].join(),h)
 loopCells.add([Math.floor(h.x/144),Math.floor(h.z/144)].join())
}
export function loopGarden(x,z){
 if(x<568||x>760||z< -1152||z> -997)return false
 for(const h of loopSites.values()){
  if(Math.abs(x-h.x)>45||Math.abs(z-h.z)>48)continue
  // Keep the original RGB turf at the 5 m planting margin of 1078.
  // CurbMargins, collision and visible paving use the surveyed revision.
  const ground=h.townStructure===4571?h.drive.surface.grain:h.drive.surface
  if(Math.hypot(x-h.x,z-h.z)<14||driveGap(ground,x,z)<5)return true
 }
 return false
}
export const loopBoxes=box=>{
 const h=loopSites.get([box[0],box[1]].join())
 return h&&h.x!==662?h.rects:[box]
}
// Fictional neighbors' cars. Ground alignment happens in the player using
// the same four-wheel pose as traffic. Leave the home driveway open.
export const cars=[]
for(const [x,model,index] of [[609.9,45,12],[705.4,46,10],[687.9,48,13],[742.5,47,13],[723.7,49,19]]){
 const {worldLine}=Array.from(loopSites.values()).find(h=>h.x===x).drive
 const [u,v]=worldLine[index],[a,b]=worldLine[index-3],[c,d]=worldLine[index+3]
 cars.push([model,u,v,Math.atan2(c-a,b-d)+(model%2?Math.PI:0)])
}
