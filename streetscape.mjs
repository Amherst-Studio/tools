import {junctionWalk} from './field/junction/landing.mjs'
import {whitneyWalk} from './field/whitney/landing.mjs'
import {strongPanel} from './field/strong/landing.mjs'
import {parkPanel,parkLandings} from './park-landing.mjs'
import {installBays,replacements} from './parking-kit.mjs'
import {ways as rotary,cell as rotaryCell} from './triangle-plan.mjs'
import {buildTriangle} from './triangle-scene.mjs'
import {pineSide,pineProfile,pondRoadside} from './pine-fronts.mjs'
import {chestnut,chestnutProfile,chestnutFronts} from './chestnut-fronts.mjs'
import {marketEdge,market} from './market.mjs'
import {mainEdge,mainStreet} from './main-street.mjs'
import {districtWalk} from './district-walk.mjs'
import {buildCommon,commonEdge,commonCell} from './common.mjs'
import {linesAndShoulders} from './north-utilities.mjs'
import {approach,schoolCorners} from './chestnut-corners.mjs'
import {localCorner,strongCorner,eastmanCorner,eastmanPlanting} from './avenue-corners.mjs'
import {setback,furnish,lowered,stats} from './walkways.mjs'
import {onLot} from './hadley-frame.mjs'
// Raised street edges and shade for central Amherst. These are reconstructions,
// not surveyed sidewalk boundaries. Cut through at mapped parking/lot entrances,
// intersections and crossings. Keep the road surface and paint continuous.
import {schoolFrame} from './school-sites.mjs'
import {bays} from './curb-parking.mjs'
import {edgeWidth,lineWidth} from './widths.mjs'
import {geography,project,random,inside} from '../src/geo.js'
import map from './map-native.mjs'
import {survey} from './map-native.mjs'
import records from '../src/town-records.json' with {type:'json'}
import {Model} from '../src/models.js'
import {height} from './graded-height.mjs'
export const geo=geography(map)
const blocks=new Map(),trees=[],lamps=[],omitted=new Set()
let parkLamp
const pi=Math.PI
const near=(x,z,pt,r)=>Math.abs(pt[0]-x)<r&&Math.hypot(x-pt[0],z-pt[1])<r
const occupied=(x,z)=>geo.local(x,z).homes.some(([u,v,w,d,a,,,p])=>{
 let dx=x-u,dz=z-v
 return p.length?inside(x,z,p):Math.abs(dx*Math.cos(a)+dz*Math.sin(a))<w/2+.65&&Math.abs(-dx*Math.sin(a)+dz*Math.cos(a))<d/2+.65
})
const marks=survey.points.filter(row=>row[3].highway==='crossing').map(row=>[row[1],row[2]])
const core=(x,z)=>x>-740&&x<0&&z>1050&&z<1915
const concrete=['#acaaa1','#ada89c','#b4afa6','#b8b3a9','#b2ada5']
const iron='#282c2a',cap='#64655c'
const streetGap=(x,z,line)=>{
 const pt=project(x,z,line.a,line.b)
 return pt.d-lineWidth(line,pt)*.5
}
let count=0,grates=0
// Miter consecutive curb sections. A joint at a bend must have one normal
// on both sides, even when the panels belong to different world cells.
function joint(p,k){
 if(k<2||k+2>=p.length)return 0
 const a=p[k]-p[k-2],b=p[k+1]-p[k-1],c=p[k+2]-p[k],d=p[k+3]-p[k+1]
 const n=Math.hypot(a,b)*Math.hypot(c,d)
 return Math.max(-.48,Math.min(.48,(a*d-b*c)/Math.max(n*.4,n+a*c+b*d,.00001)))
}
const rotaryPaths=new Set(map.roads.filter(r=>r[1]>=0).filter((_,i)=>rotary.has(i)).map(r=>r[2]))
for(let [id,[name,t,p]] of map.roads.entries()){
 if(rotaryPaths.has(p))continue
 if(t<1||t>=4||!name)continue
 const rng=random(id*4711+13),align=new Map()
 for(let i=2;i<p.length;i+=2){
  const x=p[i-2],z=p[i-1],dx=p[i]-x,dz=p[i+1]-z,len=Math.hypot(dx,dz)
  if(!len||Math.abs(x)>2750||z< -2600||z>2650)continue
  const u=dx/len,v=dz/len,n=Math.ceil(len/1.66),l=len/n
  const start=joint(p,i-2),end=joint(p,i)
  for(let sign of [-1,1])for(let j=0;j<n;j++){
   let s=(j+.5)*l,a=x+s*u,b=z+s*v,inTown=core(a,b)
   // Plow records switch sides near Pine Hollow and past Sand Hill.
   const pine=name==='Pine Street'&&b< -2190&&sign===pineSide(a)
   if(!pine&&!inTown&&!(a> -1850&&a<640&&b> -1260&&b<1350&&/^(North Pleasant Street|East Pleasant Street|Strong Street|Triangle Street|Chestnut Street|University Drive|Massachusetts Avenue|Eastman Lane|East Hadley Road|Governors Drive|Amity Street|Fearing Street|College Street|East Street|North East Street)$/.test(name)))continue
   const r=edgeWidth(t,p,i,s/len)*.5
   const at=(q,w)=>{
     const f=(s+q)/len,d=w+edgeWidth(t,p,i,f)*.5-r
     const along=q+sign*d*(start*(1-f)-end*f)
     return [a+along*u-sign*d*v,b+along*v+sign*d*u]
   }
   let [cx,cz]=at(0,r+.14)
   const cell=geo.local(cx,cz)
   let clear=true
   for(let line of cell.lines){
    if(line.name===name&&line.t===t)continue
    const c=project(cx,cz,line.a,line.b)
    if(c.d<lineWidth(line,c)*.5+1.2){clear=false;break}
   }
   if(!clear)continue
   let ramp=marks.some(pt=>near(a,b,pt,2.2))
   for(let [,kind,q] of cell.roads){
    if(kind!==-1)continue
    for(let k=2;k<q.length;k+=2)if(project(cx,cz,{x:q[k-2],z:q[k-1]},{x:q[k],z:q[k+1]}).d<2.1){ramp=true;break}
   }
   // Leave a continuous opening from the fire doors to the east road edge.
   if(cx>-58&&cx< -42&&cz>=-995.12&&cz< -968.54)continue
   const key=cell.i+','+cell.j
   if(!blocks.has(key))blocks.set(key,{mesh:new Model(),instances:[]})
   const {mesh:m,instances}=blocks.get(key)
   m.frame()
   const w=r+.065
   function point(q,d,offset){
    const [x,z]=at(q,d)
    return [x,height(x,z)+offset,z]
   }
   if(!align.has(sign))align.set(sign,setback(p,t,sign,core,occupied))
   const path=align.get(sign)[i],tone=concrete[Math.floor(rng()*concrete.length)]
   // North of the Eastman crossing, the continuous white stripe borders a
   // grass shoulder. The signal landing itself has its own geometry.
   if(name==='East Pleasant Street'&&b< -963&&b> -1261)continue
   // At the two angled crossings the landing extends past the
   // centerline clearance. End the raised walk outside both rails.
   if(pine&&sign===1&&((a> -721.18&&a< -707.6)||(a> -525&&a< -513.9)))continue
   if(pine)pineProfile(p,sign,path[j],path[j+1])
   if(p===chestnut)chestnutProfile(sign,path[j],path[j+1])
   if(approach(name,a,b,at,r,l,sign,path[j],path[j+1]))continue
   if(localCorner(name,a,b,at,r,l,sign,path[j],path[j+1]))continue
   if(commonEdge(name,a,b,sign))continue
   if(name==='Main Street'&&a> -388.3&&a< -307.2&&sign===-1)continue
   // Spring Street is also the access aisle for the two rows of bays.
   // Use the outside walks and end tapers in common.mjs, while retaining
   // the random stream that places trees on the eastern portion.
   const custom=mainEdge(name,a,b,sign)||marketEdge(name,a,b,sign)||(name==='Spring Street'&&a> -389&&a< -330.7)
   // Keep the seeded street furniture sequence on the replaced panels.
   const landing=strongPanel(name,a,sign)||parkPanel(name,a,cx,cz,at,r,l,path[j],path[j+1])
   const low=custom||landing?lowered(geo,at,r,l):furnish(m,geo,at,r,sign,l,path[j],path[j+1],tone)
   if(!custom&&!landing)count++
   if(ramp||l<1)continue
   if(low)continue
   if(!custom&&!landing&&(i*7+j+id*29+(sign===1?6:0))%25===2&&l>1.24){
      // Recessed iron drain at the edge of the gutter, modeled visually.
      const plate=(x,y,d,e,h,c)=>{
         const A=point(x,w-d,h),B=point(y,w-d,h),C=point(y,w-e,h),D=point(x,w-e,h)
         if(sign===1)m.quad(A,B,C,D,c);else m.quad(A,D,C,B,c)
      }
      plate(-.44,.44,.12,.679,.063,'#424143')
      plate(-.393,.393,.16,.632,.066,'#171a19')
      for(let k=-.38;k<.38;k+=.068)plate(k,k+.031,.16,.632,.071,'#474846')
      plate(-.4,.4,.38,.422,.073,'#5f5b53');grates++
   }
   if(pine||p===chestnut)continue
   const [tx,tz]=at(0,w+(inTown?.79:.87))
   if(tx> -59&&tx< -32&&tz> -1012&&tz< -960)continue
   if((tx>-335&&tx< -316&&tz>1595&&tz<1617)||occupied(tx,tz)||cell.lines.some(line=>line.name!==name&&streetGap(tx,tz,line)<4.5))continue
   let ground=height(tx,tz)
   if(rng()<(inTown?.20:.083)&&!trees.some(q=>near(tx,tz,q,inTown?13:20))&&!lamps.some(q=>near(tx,tz,q,7))){
     trees.push([tx,tz])
     const size=.72+rng()*.26
     const item=[15+Math.floor(rng()*6),tx,ground-.085,tz,pi*2*rng(),.68*size,size,.68*size]
     if(custom){omitted.add(trees.at(-1));continue}
     instances.push(item)
     if(inTown&&!(tx>-426&&tx< -308&&tz>=1251&&tz<1718)){
       m.frame(tx,ground+.15,tz,Math.atan2(v,u))
       m.box(0,0,0,1.347,.04,.982,'#4b4239')
       for(let s of [-1,1]){
         m.box(s*.65,.053,0,.054,.072,.99,iron);m.box(0,.05,s*.47,1.35,.084,.053,iron)
       }
     }
   }else if(rng()<.14&&!lamps.some(q=>near(tx,tz,q,28))&&!trees.some(q=>near(tx,tz,q,6))){
     lamps.push([tx,tz])
     if(custom){omitted.add(lamps.at(-1));if(inTown)rng();continue}
     // Shift the 497 lamp clear of the flared curb. Keep its old sampling
     // location until the distribution loop finishes to preserve the block.
     if(near(tx,tz,[-50.562,-519.680],.005)){
       const x=-51.02147,z=-516.04646
       m.frame(x,height(x,z),z,Math.atan2(v,u))
       parkLamp={origin:lamps.at(-1),x,z}
     }else m.frame(tx,ground,tz,Math.atan2(v,u))
     const pole=(y,z,r,k,col)=>m.rod([0,y,0],[0,z,0],r,k,col,10)
     pole(-.1,.36,.226,.21,iron);pole(.35,1.04,.147,.127,iron)
     pole(1.04,inTown?4.32:7.35,.094,.054,iron)
     if(inTown){
       for(let y of [.43,.88,1.05,3.71,4.22])pole(y,y+.067,.167,.167,cap)
       pole(4.23,4.42,.135,.215,iron)
       pole(4.42,4.95,.191,.279,'#e1dac3')
       for(let s of [-1,1])for(let t of [-1,1])m.rod([s*.117,4.41,t*.117],[s*.19,4.985,t*.19],.021,.021,iron,5)
       pole(4.965,5.19,.337,.061,iron);pole(5.161,5.319,.056,.02,iron)
       m.rod([0,3.88,0],[.774,3.88,0],.026,.023,iron,6)
       m.box(.423,3.29,0,.596,1.128,.023,rng()<.5?'#2b5265':'#713841')
       for(let k of [-1,1])m.box(.423,3.29+k*.495,0,.545,.034,.029,'#ceb58a')
     }else{
       m.rod([0,7.34,0],[0,7.7,-sign*.43],.063,.057,iron,6)
       m.rod([0,7.7,-sign*.43],[0,7.7,-sign*2],.057,.052,iron,6)
       m.box(0,7.67,-sign*2.1,.41,.16,.889,iron)
       m.box(0,7.58,-sign*2.1,.3,.05,.719,'#d1d1bd')
     }
   }
  }
 }
}
if(parkLamp){
 parkLamp.origin[0]=parkLamp.x
 parkLamp.origin[1]=parkLamp.z
}
// Keep replacement choices local to the new corner. A skipped draw
// in an earlier section otherwise reshuffles the entire road.
for(const list of [trees,lamps])for(let i=list.length-1;i>=0;i--)
 if(omitted.has(list[i]))list.splice(i,1)
parkLandings(blocks)
schoolCorners(blocks.get("2,5").mesh)
chestnutFronts(blocks,occupied)
pondRoadside(blocks)
buildCommon(blocks.get(commonCell))
districtWalk(blocks,geo,trees,streetGap)
market(blocks)
mainStreet(blocks)
for(const [key,fn]of [['-2,1',strongCorner],['-1,-7',eastmanCorner]]){
 if(!blocks.has(key))blocks.set(key,{mesh:new Model(),instances:[]})
 fn(blocks.get(key).mesh)
}
// Use historical Town of Amherst site points where a fixture clears the
// roadway, simulated tree wells and current building polygons. Yaw is inferred.
const installed={seats:0,bins:0,recycling:0}
for(const kind of Object.keys(installed)){
 for(const [id,x,z,type,status] of records[kind]){
  if((status||type)!=='Existing'||occupied(x,z))continue
  const seat=kind==='seats',road=geo.nearest(x,z)
  if(!road||road.d<lineWidth(road,road)/2+(seat?.38:.3)||trees.some(t=>near(x,z,t,seat?1.5:.73))||lamps.some(t=>near(x,z,t,seat?1.4:.58)))continue
  const cell=geo.local(x,z),key=cell.i+','+cell.j
  if(!blocks.has(key))blocks.set(key,{mesh:new Model(),instances:[]})
  const {mesh:m}=blocks.get(key)
  m.frame(x,height(x,z),z,Math.atan2(x-road.x,road.z-z))
  if(seat){
   const color=type==='Steel Plastic Slats'?'#34423a':'#785842'
   for(const s of [-1,1]){
    for(let v of [-1,1])m.box(s*.73,.29,v*.197,.073,.802,.061,iron)
    m.box(s*.73,.802,-.19,.061,.619,.061,iron)
    m.box(s*.73,.788,0,.065,.064,.54,iron)
   }
   for(let j=0;j<6;j++){
    m.box(0,.555,-.225+j*.09,1.82,.065,.074,color)
    m.box(0,.64+j*.094,-.238,1.82,.069,.057,color)
   }
  }else{
   const color=kind==='recycling'?'#255171':type==='Plastic Barrel'?'#354c39':'#283831'
   m.rod([0,-.14,0],[0,1.148,0],.287,.343,color,16)
   for(let j=0;j<12;j++){
    let a=pi*j/6
    m.rod([.31*Math.cos(a),.032,.31*Math.sin(a)],[.36*Math.cos(a),1.17,.36*Math.sin(a)],.025,.025,iron,5)
   }
   for(let y of [.238,1.08,1.151])m.rod([0,y,0],[0,y+.046,0],.376,.376,color,20)
   m.rod([0,1.197,0],[0,1.207,0],.255,.255,'#111912',20)
  }
  installed[kind]++
 }
}
console.log({installed})
// Lay out stalls along the edges of mapped off-street lots. Never place
// on a through road, across an access aisle or over the entrance steps.
const cars=[],wild=schoolFrame('wild'),office=schoolFrame("middle")
for(let [id,[kind,p]] of map.areas.entries()){
 if(kind!=='lot'||Math.abs(p[0])>3250||p[1]<-1450||p[1]>3850)continue
 const rng=random(id*159733+118)
 for(let i=0;i<p.length;i+=2){
  const x=p[i],z=p[i+1],dx=p[(i+2)%p.length]-x,dz=p[(i+3)%p.length]-z
  let len=Math.hypot(dx,dz),n=Math.floor(len/2.84)
  if(n<3)continue
  let u=dx/len,v=dz/len,step=len/n
  for(let j=1;j<n-1;j++){
   const s=(j+.5)*step
   const side=inside(x+s*u-1.6*v,z+s*v+1.6*u,p)?1:-1
   const cx=x+s*u-side*3.1*v,cz=z+s*v+side*3.1*u
   if(![-1.21,1.21].every(q=>[-2.55,2.55].every(d=>inside(cx+q*u-d*v,cz+q*v+d*u,p))))continue
   if(occupied(cx,cz)||cars.some(a=>near(cx,cz,a,2.76))||trees.some(a=>near(cx,cz,a,3.3)))continue
   // The district lot has individually placed angled stalls at the front.
   const [east,south]=office.local(cx,cz)
   if(east>8&&east<69&&south>3&&south<20)continue
   const cell=geo.local(cx,cz)
   if(cell.lines.some(l=>streetGap(cx,cz,l)<3.6))continue
   if([...cell.roads].some(([,type,q])=>{
     if(type!==-1) return false
     for(let j=2;j<q.length;j+=2)if(project(cx,cz,{x:q[j-2],z:q[j-1]},{x:q[j],z:q[j+1]}).d<3.52)return true
     return false
   }))continue
   if(Math.abs(height(cx-2*v,cz+2*u)-height(cx+2*v,cz-2*u))>.25)continue
   const key=cell.i+','+cell.j
   if(!blocks.has(key))blocks.set(key,{mesh:new Model(),instances:[]})
   const {instances,mesh:m}=blocks.get(key)
   // Consume the same seeded parking choices and quota outside Hadley.
   // Substitute the site plan for these stalls only after selection.
   const [uSite,vSite]=wild.local(cx,cz)
   const replaced=replacements.has(id)||onLot(cx,cz)||(uSite>-80&&uSite<34&&vSite>-56&&vSite< -8)||
       (uSite>-132&&uSite< -89&&vSite>3&&vSite<75)
   if(rng()<.39&&cars.length<1600){
     let a=Math.atan2(v,u)+(rng()<.25?pi:0)+(rng()-.5)*.055
     const size=.9+.095*rng()
     const item=[44+Math.floor(rng()*6),cx,height(cx,cz)+.012,cz,a,size,1+rng()*.08,size]
     if(!replaced)instances.push(item)
     cars.push([cx,cz])
   }
   if(replaced)continue
   m.frame()
   function end(a,d){
     const x=cx+u*a-d*v,z=cz+v*a+d*u
     return [x,height(x,z)+.023,z]
   }
   const a=step*.5
   for(let d=-2.34;d<2;d+=1.17)
     m.quad(end(a,d),end(a,d+1.17),end(a+.097,d+1.17),end(a+.097,d),'#d3ceb9')
  }
 }
}
let curbCars=0
for(let {key:id,x,z,u,v,radius,gap} of bays(geo)){
   const cell=geo.local(x,z),key=cell.i+','+cell.j
   const rnd=random(71341*id)
   if(!blocks.has(key))blocks.set(key,{mesh:new Model(),instances:[]})
   const {instances}=blocks.get(key)
   if(rnd()>.68||occupied(x,z)||cars.some(c=>near(x,z,c,5.55)))continue
   let yaw=Math.atan2(u,-v)+(rnd()-.5)*.014
   const size=.903+.064*rnd()
   instances.push([44+Math.floor(rnd()*6),x,height(x,z)+.012,z,yaw,size,1,size])
   cars.push([x,z]);curbCars++
}
if(!blocks.has('0,-7'))blocks.set('0,-7',{mesh:new Model(),instances:[]})
if(!blocks.has(rotaryCell))blocks.set(rotaryCell,{mesh:new Model(),instances:[]})
buildTriangle(blocks.get(rotaryCell))
eastmanPlanting(blocks)
linesAndShoulders(blocks,geo)
installBays(blocks,trees,lamps)
import {schoolRoute} from './schoolpath.mjs'
schoolRoute(blocks)
if(!blocks.has('4,7'))blocks.set('4,7',{mesh:new Model(),instances:[]})
whitneyWalk(blocks.get('4,7').mesh)
for(const key of ['3,10','3,11']){
 if(!blocks.has(key))blocks.set(key,{mesh:new Model(),instances:[]})
 junctionWalk(blocks.get(key).mesh,key)
}
console.log({walks:stats,curbCars,grates,panels:count,trees:trees.length,lamps:lamps.length,streetCells:blocks.size,parked:cars.length})
export {lamps,trees}
export default blocks
