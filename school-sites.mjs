// Local U follows each school's long entrance wall. V increases toward
// the drive at the high school and the district office parking at ARMS.
import {highTurn} from './high-drive.mjs'
import measures from '../src/school-survey.json' with {type:'json'}
import {highDivider,middleDivider} from './school-drives.mjs'
import {inside} from '../src/geo.js'
import scan from '../src/wildwood.json' with {type:'json'}
import parking from '../src/wildwood-parking.json' with {type:'json'}
import {tableSolids} from './wildwood/tables.mjs'
import {westRackSolids} from './wildwood/pad.mjs'
import {wildwoodFlagSolid} from './wildwood-flag.mjs'
export function schoolFrame(name){
 const {origin:[x,z,a],fits}=name==='wild'?scan:measures[name],c=Math.cos(a),s=Math.sin(a)
 return {x,z,a,c,s,heights:Object.fromEntries(Object.entries(fits).map(([k,v])=>[k,v.height])),
   world:(u,v)=>[x+c*u-s*v,z+s*u+c*v],
   local:(X,Z)=>[(X-x)*c+(Z-z)*s,(Z-z)*c-(X-x)*s]}
}
const wild=schoolFrame('wild'),high=schoolFrame('high'),middle=schoolFrame('middle')
// Game ground RGB only. The NOAA land class remains in the alpha byte.
// Campus paving uses approximate MassGIS extents, independently of routing.
const paving=[89,86,101],yard=[111,139,67],bed=[108,93,68]
// The six-corner underpaint keeps the ground classification and plant
// sequence stable. Vehicle clearance uses the complete registered boundary
// of PARKING 999 including the walk at 7386. Consumers close the ring.
const islandWildRGB=[[-42,-34.8],[18,-35.7],[22,-33.5],[21,-30.8],[18,-29.1],[-42,-28.6]]
const [du,dv]=parking.registration.offsetUV
export const islandWild=parking.median.ring.slice(0,-1).map(([u,v])=>[u+du,v+dv])
// The high school building and its east approach have different axes.
// Keep the drivable band independent of the rotated auditorium facade.
// These coordinates trace the spring 2025 pavement, including the turn.
const highSite=(...rows)=>rows.flatMap(q=>high.local(...q))
const sites=[
 [wild,[
  // The two aprons extend outside a simple corridor around the centerline.
  // Widths and end flares are estimated from MassGIS spring 2025.
  [paving,[-64.2,-109.6,-42.2,-101.8,-52,-96.4,-63.7,-80.1,-81,-61.2,-97,-43.3,-100,-37.4,-98,-29.9,-108,-20,-115.4,-33.3,-111.4,-44.2,-86.9,-71.4,-66.6,-93.5,-61.7,-103.8]],
  [paving,[-116.1,-43,-107.2,-35.3,-121.6,-17.67,-127.7,-13,-134.4,-20.3,-128,-29.6]],
  [paving,[-122,-34,-113,-30.3,-98,-24,-88,-19,-77,-18,-79,-10,-93,-9,-103.2,-12.7,-113,-21,-129,-32.5]],
  [paving,[-87,-9,-78,-22,-60,-48,-47,-54,12,-55,20,-54,27,-50,32,-43,32,-27,27,-17,21,-10,10,-8]],
  [yard,[-62,-29,-56,-36,-41,-39,-41,-28,-54,-26]],
  [yard,islandWildRGB.flat()],
  [yard,[-66.5,-6.1,20,-6.1,20,1,-66.5,1]],
  [yard,[-89,78,37,78,37,116,-89,116]],
  [paving,[-88,-14,-72,-12,-66,-10,-67,-7,-85,-10]],
  [paving,[-128,4,-91,4,-87,14,-87,61,-94,73,-114,73,-129,57]],
  [paving,[20,-5,34,-5,37,20,36,80,19,80]],
  [paving,[-62,71,20,71,20,80,-69,79]],
  [bed,[-84,82,-59,82,-59,102,-84,102]],
  [bed,[-10,85,13,85,13,100,-10,100]],
  [bed,[-38,-58,-30,-58,-30,-54.7,-38,-54.7]]
 ]],
 [high,[
  [paving,[-105,8,-77,19,-60,21,-35,20,29,48,45,48,47,66,30,66,-49,35,-64,41,-80,31,-105,21]],
  [paving,[-78,88,-65,43,-58,25,-26,32,42,62,32,89,-45,88]],
  [yard,[-105,-.2,-3,-.2,-3,20,-17,26,-35,19,-60,21,-77,19,-105,8]],
  [yard,[.1,28.5,41,28.5,41,-4,57,-4,56,31,52,42,42,47,31,47,.1,34]],
  [yard,highDivider.flat()],
  [paving,highSite(...highTurn)],
  [bed,[1,28.3,40,28.3,39,31,1,31]],
  [bed,[-103,.1,-7,.1,-7,2.2,-102,2.2]]
 ]],
 [middle,[
  [paving,[-23,-96,-8.6,-96,-8.6,3,-15,15,-27,21,-37,24,-43,18,-24,7,-19,1]],
  [paving,[-64,-86,-23,-86,-23,-50,-23,4,-33,10,-49,20,-57,-21]],
  [paving,[17,4,67,4,67,18,50,24,10,24]],
  [yard,[-8.65,.2,17,.2,17,4.7,10.2,23,-3,26,-9,12]],
  [paving,[-73,-128,-8.61,-128,-8.61,-76,-55,-61,-78,-115]],
  [yard,middleDivider.flat()],
  [yard,[-8.7,-80,.15,-80,.15,-49,-8.7,-49]],
  [yard,[-8.7,-28.8,.15,-28.8,.15,.2,-8.7,.2]],
  [yard,[0,0,90,0,90,4.8,0,4.8]],
  [bed,[-2,-78,.4,-78,.4,-51,-2,-51]],
  [bed,[-2,-27,.4,-27,.4,-4,-2,-4]],
  [bed,[0,-.1,90,-.1,90,1.6,0,1.6]]
 ]]
]
const tiles=new Map()
for(const [frame,parts] of sites)for(const [color,p] of parts){
 const xs=[],zs=[]
 for(let i=0;i<p.length;i+=2){
   const [x,z]=frame.world(p[i],p[i+1]);xs.push(x);zs.push(z)
 }
 const points=xs.flatMap((x,i)=>[x,zs[i]])
 const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...zs),bottom=Math.max(...zs)
 for(let i=Math.floor(left/144);i<=Math.floor(right/144);i++)for(let j=Math.floor(top/144);j<=Math.floor(bottom/144);j++){
  const key=i+','+j
  if(!tiles.has(key))tiles.set(key,[])
  tiles.get(key).push({left,right,top,bottom,points,color})
 }
}
export const schoolSurfaces=tiles
export function schoolColor(layers,x,z){
 for(let i=layers.length-1;i>=0;i--){
  const a=layers[i]
  if(x>=a.left&&x<=a.right&&z>=a.top&&z<=a.bottom&&inside(x,z,a.points))return a.color
 }
}
export function applySchoolSurface(key,i,j,pixels){
 const layers=tiles.get(key)
 if(!layers)return
 for(let b=0,k=0;b<288;b++)for(let a=0;a<288;a++,k+=4){
   const color=schoolColor(layers,i*144+(a+.5)/2,j*144+(b+.5)/2)
   if(color)pixels.set(color,k)
 }
}

// Reject a new source pack if it adds unrelated features to these cells.
export function schoolTile(key,meta){
 if(key==='1,1'||key==='1,2'){
   const [items,buildings,signs]=meta
   const door=key==='1,2',poly=buildings[0]?.[5]
   if(items.length||buildings.length!==Number(door)||signs.length!==(door?0:2)||
      !signs.every(([s])=>s==='WILDWOOD ELEMENTARY')||
      (door&&(buildings[0][0]!==156.4||buildings[0][1]!==299.5||poly.length!==80||
       poly.some((q,i)=>Math.abs(q-wild.world(...scan.outline[(i>>1)+(i>=46?4:0)])[i%2])>.001))))
       throw Error('Review Wildwood geometry '+key)
   if(door)poly.splice(46,0,...scan.outline.slice(23,27).flatMap(p=>wild.world(...p)))
   return true
 }
 const target=key==='1,7'?[176.4,1023.6,'HIGH']:key==='2,4'?[369,598.5,'MIDDLE']:null
 if(!target)return false
 const [x,z,name]=target
 if(meta[0].length||meta[1].length!==1||meta[1][0][0]!==x||meta[1][0][1]!==z||
    meta[2].length!==2||!meta[2].every(([s])=>s==='AMHERST REGIONAL '+name+' SCHOOL'))
   throw Error('Review base geometry in school cell '+key)
 // The map includes the entrance canopy in the aerial roof outline.
 // At grade there are four supports and a recessed three-door vestibule.
 if(name==='MIDDLE'){
    const wall=meta[1][0][5]
    if(wall.length!==66||wall[20]!==352.4||wall[23]!==659.2)throw Error('Review middle school canopy')
    const entry=[[-.15,-34.69],[-3.14,-34.69],[-3.14,-35.44],[-.91,-35.44],
      [-.91,-42.32],[-3.14,-42.32],[-3.14,-43.06],[-.27,-43.06]]
    wall.splice(14,16,...entry.flatMap(q=>middle.world(...q)))
 }
 return true
}

// Align the native journal and atlas with the curbside views. Each
// destination is a projection on the original connected routable graph.
export function schoolStops(data,geo){
 const ids=new Map(geo.largest.map((n,i)=>[n,i]))
 for(const [i,frame,u,v,heading,street] of [
   [2,wild,-48.9,-14.66,.886,''],[3,middle,-14,-28,-.45,''],[4,high,-20,38,1.747,'Regional High School Drive']
 ]){
   const [cx,cz]=frame.world(u,v),{x,z,a,b}=geo.snap(cx,cz,street)
   const A=ids.get(a),B=ids.get(b)
   if(Math.hypot(x-cx,z-cz)>1||!data.nodes[A]?.slice(2).includes(B)||
    [[a,A],[b,B]].some(([p,k])=>Math.hypot(data.nodes[k][0]-p.x,data.nodes[k][1]-p.z)>.002))
      throw Error('School entrance projection failed at '+street)
   const row=data.stops[i]
   row[0]=+x.toFixed(3);row[1]=+z.toFixed(3);row[2]=heading;row[6]=A;row[7]=B
 }
 return data
}

// Static objects large enough to impede a car or a person. Split the
// playset into decks so the area around it is still walkable.
export const wildProps=new Map()
function solid(u,v,w,d,angle=0){
 const [x,z]=wild.world(u,v),key=Math.floor(x/144)+','+Math.floor(z/144)
 if(!wildProps.has(key))wildProps.set(key,[])
 wildProps.get(key).push([x,z,w,d,wild.a+angle,[]])
}
solid(-34,-56.35,4.74,.206)
solid(...wildwoodFlagSolid(parking))
for(const rack of [...westRackSolids(wild),...tableSolids(wild)]){
 const key=Math.floor(rack[0]/144)+','+Math.floor(rack[1]/144)
 if(key!=='0,2')throw Error('Review Wildwood west rack owner cell')
 if(!wildProps.has(key))wildProps.set(key,[])
 wildProps.get(key).push(rack)
}
solid(-49.37,-5.387,2.108,.62)
// Amherst's 2009 TOA09_INFRA (CC BY 4.0, see CREDITS.md), rigidly
// registered to the 12 front bay corners of structure 10646. Fixture
// class is inferred from the 2015 electrical survey and the location.
export const wildEntranceLights=[
  [11618,-50.729,-3.614,'walk'],[11619,-30.228,-3.822,'walk'],
  [11620,-10.032,-3.811,'walk'],[11621,10.114,-3.901,'walk'],
  [11587,-52.307,-56.521,'lot'],[11588,-17.885,-57.706,'lot']
]
for(const [,u,v,type] of wildEntranceLights){
 const size=type==='lot' ? .5 : .42
 solid(u,v,size,size)
}
for(const u of [-47.25,-37.98])solid(u,-3.86,1.26,3.72)
for(const u of [-20.42,0,16.83])solid(u,-5.58,2.05,.56)
for(const z of [10.32,61.35])for(const s of [-1,1])solid(28.23,z+s*11.78,.226,.226)
for(const [u,n] of [[9.25,6],[-5.52,4]])solid(u,91.87,1.04,1.885*n+.13)
solid(-72.6,91.93,12.35,1.91)
solid(-67.6,95.25,2.21,3.72)
solid(-80.04,91.93,2.8,1.44)
for(const u of [-77.6,-72.6])solid(u,95.27,1.067,4.56)
for(const u of [-26,30])for(const s of [-1,1])solid(u-.98,124+3.12*s,1.96,.144)

for(const v of [-48.2,-43.83,-34.05,-29.6]){
 const [x,z]=middle.world(-8.025,v),key=Math.floor(x/144)+','+Math.floor(z/144)
 if(!wildProps.has(key))wildProps.set(key,[])
 wildProps.get(key).push([x,z,.315,.313,middle.a,[]])
}
