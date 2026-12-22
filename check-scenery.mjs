import {checkRampRaster,schoolyardLines} from './field/crossing/check-raster.mjs'
import {exitMask} from './next-court/exit-mask.mjs'
import {checkWhitneyApron} from './field/whitney/check-apron.mjs'
import {checkJunctionApron} from './field/junction/check-apron.mjs'
import {junctionWalk} from './field/junction/landing.mjs'
import {junctionPoles,junctionSolids} from './field/junction/supports.mjs'
import {junctionHomes,junctionBoxes,junctionKits} from './field/junction/entry/site.mjs'
import {Model} from '../src/models.js'
import {replaceBoxes,keepOtherKits} from './field/whitney/entry/site.mjs'
import {whitneySolids} from './field/whitney/supports.mjs'
import {controlColors} from './field/strong/check-apron.mjs'
import {checkWildwoodRaster} from './wildwood/check-raster.mjs'
import {exitCap} from './next-court/cap.mjs'
import {checkParkGround,parkGroundComplete} from './park/park-ground.mjs'
import {lineWidth} from './widths.mjs'
import {height} from './graded-height.mjs'
import {checkParkCars,parkCell} from './park-cars.mjs'
import {replacedInstance} from './kendrick.mjs'
import {cell as rotaryCell,paved as rotaryPaved,solid as rotarySolid} from './triangle-plan.mjs'
import {marketCar,forecourtPoint} from './village.mjs'
import {furniture} from './cushman-streets.mjs'
import {changeShell,former} from './montague.mjs'
import {fitEntrance} from './stoops.mjs'
import southTexels from './pavement/south-texels.json' with {type:'json'}
import {southReturn} from './cherry-throat.mjs'
import {returns} from './cherry-corners.mjs'
import {inside as inArc} from '../src/geo.js'
import {mainBays} from './district-walk.mjs'
import {spaces as mainSpaces,edge as mainEdge} from './main-plan.mjs'
import {pavement} from './market.mjs'
import {commonCell,commonAt,commonParking} from './common.mjs'
import {artsCell,arts,footprints as artsBases} from './bromery.mjs'
import * as schoolPath from './schoolpath-plan.mjs'
import * as quad from './quad-site.mjs'
import * as college from './college-site.mjs'
import {cemeteryDrives,villageDrives,rotaryWidths,collegeWidths} from './widths.mjs'
import {loopCells,loopBoxes,loopGarden} from './loop-sites.mjs'
import garage175 from './homeward/garage-signature.json' with {type:'json'}
import {schoolApron,schoolVerge} from './chestnut-corners.mjs'
import {pineReturn} from './pine-corners.mjs'
import {junctionSurface} from './avenue-corners.mjs'
// Verify the *shipped* layer against the source pack. Town Hall and curb work
// must not displace the roads or the schools or silently replace addresses.
import {readFileSync as read} from 'node:fs'
import {createHash} from 'node:crypto'
import {inflateSync} from 'node:zlib'
import assert from 'node:assert/strict'
import groveRecord from './exit-court/3515/packet.json' with {type:'json'}
import {siteSolids3515} from './exit-court/3515/site.mjs'
import {property3515} from './exit-court/3515/roof.mjs'
import eastRecord from './next-court/3528/packet.json' with {type:'json'}
import {property3528} from './next-court/3528/roof.mjs'
import {siteSolids3528} from './next-court/3528/site.mjs'
import fixture from './next-court/context.json' with {type:'json'}
import {contextPlants,contextSolids} from './next-court/context.mjs'
import {parkedEast,checkCars3528} from './next-court/parked.mjs'
import {property3531} from './court/roof.mjs'
import {gardenSolids} from './court/garden.mjs'
import courtFeatures from '../src/court/features.json' with {type:'json'}
import {siteSolids} from './court/site.mjs'
import courtRecords from '../src/court/sections.json' with {type:'json'}
import courtTie from '../src/court/site-contact.json' with {type:'json'}
import map from './map-native.mjs'
import gardens from './school-gardens.mjs'
import {onLot,local,world,wings} from './hadley-frame.mjs'
// Daybreak-to-survey delta, frozen as 159 half-metre indices. Keep the
// ordinary 5.1 m road test everywhere outside these individual texels.
const southCut=new Set(southTexels),southFit=southReturn(map.roads.filter(r=>r[1]>=0)[717][2])
const southFoot=southFit.polygon.flat()
assert.equal(southCut.size,159)
for(const texel of southCut){
 const x=576+(texel%288+.5)/2,z=-1152+(Math.floor(texel/288)+.5)/2
 assert(inArc(x,z,southFoot)||southFit.sample.some(([u,v],i,path)=>{
    if(!i)return false
    const [a,b]=path[i-1]
    return project(x,z,{x:a,z:b},{x:u,z:v}).d<=.10001
 }),'outside registered Cherry return '+[x,z])
}
const replaced=new Set(['-2689.9,3727.8','-2625.8,3808.5','-2825,3577.4','-2831.1,3635.3','-2789.1,3514.1','-2737.8,3477.7','-2899.9,3619.6'])
const hadleyWings=Object.values(wings).map(w=>w.p.flatMap(pt=>world(...pt)))
let mallObstacles=0
import {railProps} from './railroad.mjs'
import {yardSolids} from './gable-gardens.mjs'
import {railSolids} from './cherry-rails.mjs'
import {pinePoles,pineWalls,pineCars} from './pine-fronts.mjs'
import {drivewayCars} from './frontage-art.mjs'
import {schoolPoles,yardParking} from './chestnut-fronts.mjs'
import frontage from '../src/lane-fronts.json' with {type:'json'}
import {homeAt,lots as homeLots,gardenAt,yard} from './house-sites.mjs'
import {wildProps,schoolSurfaces,schoolColor,schoolTile} from './school-sites.mjs'
import {inside,project,roadWidth,geography} from '../src/geo.js'
import survey from '../src/road-survey.json' with {type:'json'}
import bridges from '../src/bridges.json' with {type:'json'}
import rules from '../Unity/Assets/Resources/RoadRules.json' with {type:'json'}
import mill from '../Unity/Assets/Resources/MillSurvey.json' with {type:'json'}
function onTrail(x,z){
 if(x< -444||x> -140||z< -2921||z> -2792)return false
 const lines=[mill.lester154417094,mill.beach545329497,
    [[-177,-2845],[-176.47,-2856],[-174.83,-2866],[-174.95,-2876],[-177.78,-2887],[-180,-2893]]]
 return lines.some(p=>p.slice(1).some(([u,v],i)=>project(x,z,{x:p[i][0],z:p[i][1]},{x:u,z:v}).d<3.25))
}
import town from '../src/town-records.json' with {type:'json'}
const geo=geography(map)
const widths=new Map()
for(let [id,[n,t,p]] of map.roads.filter(r=>r[1]>=0).entries()){
 const row=rules.profile[id][3]
 if(row){
   assert.equal(row.length,p.length/2)
   if(rotaryWidths.has(id))assert.deepEqual(row,rotaryWidths.get(id))
   else if(collegeWidths.has(id))assert.deepEqual(row,collegeWidths.get(id))
   else if(cemeteryDrives.has(id))assert(t===0&&row.every(w=>w===cemeteryDrives.get(id)))
   else if(villageDrives.has(id)){
      assert.equal(t,0)
      assert.deepEqual(row,villageDrives.get(id))
   }
   else assert(row.every(w=>w>=4.85&&w<=18.29))
   widths.set(p,row)
 }
}
function curbRadius(l,q){
 const w=l.schoolyardWidth??widths.get(l.path)
 if(!w)return roadWidth(l.t)*.5
 const i=l.k/2,r=Math.hypot(q.x-l.a.x,q.z-l.a.z)/Math.hypot(l.b.x-l.a.x,l.b.z-l.a.z)
 return (w[i-1]*(1-r)+w[i]*r)*.5
}
let editedTiles=0,changedPixels=0,parallel=0
const civic=[0,0]
const load=dir=>({index:JSON.parse(read(dir+'index.bin')),data:read(dir+'world.bin')})
const before=load('native/data/'),after=load('Unity/Assets/StreamingAssets/Amherst/')
const at=({data,index},key)=>{const [start,n]=index[key];return data.subarray(start,start+n)}
function unpack(buf){
 let tile=inflateSync(buf),end=4+tile.readUInt32LE(0),off=end+288*288*4
 return [JSON.parse(tile.subarray(4,end)),tile.subarray(end,off),tile.subarray(off)]
}
assert.deepEqual(Object.keys(before.index),Object.keys(after.index))
const parking=JSON.parse(read('src/parking.json'))
const candidates=new Map(parking.spaces.map(([fid,a,b,x,z,yaw])=>[[x,z].join(),yaw]))
const bases=parking.solar.flatMap(([,,,,,,a,rows])=>rows.map(([,,x,z])=>[x,z,.66,.66,a,[]]))
const barriers=new Map([...bases,rotarySolid,...railSolids,...pineWalls,...yardSolids,...railProps].map(row=>[row.slice(0,2).join(),row]))
const solids=new Map([...frontage.hardware,...schoolPoles,...pinePoles,...furniture].map(([id,type,x,z])=>[[x,z].join(),[id,type]]))
let schools=0,cherryTiles=0,parked=0,trees=0,changed=0,blocks=0,tower=0
const lots=map.areas.filter(a=>a[0]==='lot').map(a=>a[1])
// The browser introduced a large double-sided name board at each stop.
// Check each removed 3-box mesh and its labels, retaining every other sign.
const formerBoards=new Map([['99,80','QUABBIN'],['17,-24','ATKINS'],['41,11','HAWLEY'],['43,7','HILL']])
const islandRows=new Map()
// Three northern-border cells were absent before the additional
// Franklin and Worcester pages. Preserve the previous test separately.
const extraIslandPixels=new Map([['125,-59',0],['144,-59',0],['145,-59',0]])
let recovered=0
// Independent scan lines. Include half a pixel along anti-aliased edges.
for(const water of JSON.parse(read('src/reservoirs.json')).waters)for(const ring of water.loops.slice(1)){
 const zs=ring.map(p=>p[1])
 for(let z=Math.floor(2*Math.min(...zs));z<=2*Math.max(...zs);z++){
   const y=(z+.5)*.5,edges=[]
   for(let j=1;j<ring.length;j++){
     const [u,v]=ring[j-1],[a,b]=ring[j]
     if((v>y)!==(b>y))edges.push(u+(a-u)*(y-v)/(b-v))
   }
   edges.sort((a,b)=>a-b)
   assert.equal(edges.length%2,0)
   for(let j=0;j<edges.length;j+=2){
     for(let k=z-1;k<=z+1;k++){
       if(!islandRows.has(k))islandRows.set(k,[])
       islandRows.get(k).push([edges[j]-.5,edges[j+1]+.5])
     }
   }
 }
}
const counts=new Set(),mainParked=new Set()
let parkOccupancy=0
let wildwoodChecked=false
const rampPages=new Set(['0,1','0,2'])
const junctionPages=new Set(['3,10','3,11'])
function checkJunctionFaces(key,mesh){
 // Remove only a unique, byte-identical walk and the exact new suffix.
 // What remains must be the complete Whitney release in both channels.
 assert.equal(mesh.length%72,0)
 const north=key==='3,10',half=mesh.length/2
 const walk=junctionWalk(new Model(),key)
 const suffix=north?[junctionPoles(key)]:junctionHomes()
 assert.equal(suffix.length,north?1:2)
 const bytes=a=>Buffer.from(Float32Array.from(a).buffer)
 const w=bytes(walk.pos),start=mesh.subarray(0,half).indexOf(w)
 assert(w.length>0&&start>=0&&start%36===0&&mesh.subarray(0,half).lastIndexOf(w)===start,
        'Missing or duplicated Junction walkway in '+key)
 const prior=[]
 for(const [i,field]of ['pos','col'].entries()){
   const channel=mesh.subarray(i*half,(i+1)*half),extra=Buffer.concat(suffix.map(m=>bytes(m[field])))
   const stop=half-extra.length
   assert(stop>=start+w.length&&channel.subarray(start,start+w.length).equals(bytes(walk[field])),
          'Junction walk '+field+' in '+key)
   assert(extra.length>0&&channel.subarray(stop).equals(extra),'Junction additions '+field+' in '+key)
   prior.push(channel.subarray(0,start),channel.subarray(start+w.length,stop))
 }
 const original=Buffer.concat(prior)
 assert.equal(original.length,north?8537*72:0)
 if(north)assert.equal(createHash('sha256').update(original).digest('hex'),
                       '5db883ff12c226814144575f4817c7a286103be90748256b08b1bd81f72462c2',
                       'Original Whitney poles, streets and colours')
}
for(const key of Object.keys(before.index)){
 const b=at(before,key),a=at(after,key)
 if(a.equals(b))continue
 changed++
 const [old,terrain,oldMesh]=unpack(b),[current,packedGround,mesh]=unpack(a)
 // Validate every Village Park delta first, then apply all the previous
 // per-texel street and land cover checks against the reconstructed page.
 let ground=checkParkGround(key,terrain,packedGround)
 if(key==='0,1')ground=controlColors(ground)
 if(key==='4,7')ground=checkWhitneyApron(ground)
 if(junctionPages.delete(key)){
   ground=checkJunctionApron(key,ground)
   checkJunctionFaces(key,mesh)
 }
 if(rampPages.delete(key))ground=checkRampRaster(key,terrain,ground,geo)
 if(key==='0,1'){
    ground=checkWildwoodRaster(terrain,ground,map)
    wildwoodChecked=true
 }
 if(key==='1,-4'||key==='1,-3'){
    const revised=Buffer.from(terrain)
    const restore=exitMask(key,revised)
    exitCap(key,revised)
    // Check the exit strokes alone. Feed all prior road and verge edits
    // back through their independent checks below without masking them.
    ground=Buffer.from(ground)
    let replacedPixels=0
    for(let k=0;k<terrain.length;k+=4){
       if(terrain.readUInt32LE(k)===revised.readUInt32LE(k))continue
       assert.equal(revised.readUInt32LE(k),ground.readUInt32LE(k),'unexpected 5510 driveway raster')
       ground.writeUInt32LE(terrain.readUInt32LE(k),k)
       replacedPixels++
    }
    assert.equal(replacedPixels,key==='1,-4'?109:56)
    if(restore){restore();assert(revised.equals(terrain))}
 }
 const school=schoolTile(key,old),layers=schoolSurfaces.get(key)
 if(school)schools++
 const [cx,cz]=key.split(',').map(Number)
 const site=cx>=-22&&cx<=-17&&cz>=23&&cz<=27
 let collision=key===artsCell?artsBases:key===college.core?college.solids:old[1].filter(([x,z])=>!replaced.has([x,z].join())).flatMap(box=>homeAt.get([box[0],box[1]].join())?.rects||[box]).flatMap(loopBoxes).flatMap(changeShell)
 // Retain the old native-data input as well as a regenerated source.
 // Only the two reviewed 175 rectangles can differ from that baseline.
 if(key==='4,-8')for(const {from,to} of garage175.boxes){
    const keys=[from,to].map(b=>JSON.stringify(b))
    const hits=collision.flatMap((box,i)=>keys.includes(JSON.stringify(box))?[i]:[])
    assert.equal(hits.length,1,'garage and connector must each appear once')
    collision[hits[0]]=to
 }
 if(key==='0,-3'){
    const {instance,collider,proposedCollider}=groveRecord.alignment
    assert.deepEqual(old[0].filter(([id,x,,z])=>id===41&&x===141.8&&z===-406.5),[instance])
    assert.deepEqual(collision[0],collider)
    assert.equal(collision.filter(([x,z])=>x===141.8&&z===-406.5).length,1)
    collision[0]=property3515(groveRecord).collider
    assert.deepEqual(collision[0],proposedCollider)
 }
 if(key==='1,-4'){
    const {instance,collider}=eastRecord.alignment
    const hits=collision.flatMap(([x,z],i)=>x===152.4&&z===-461.4?[i]:[])
    assert.equal(hits.length,1)
    assert.deepEqual(collision[hits[0]],collider)
    assert.deepEqual(old[0].filter(([id,x,,z])=>id===41&&x===152.4&&z===-461.4),[instance])
    collision[hits[0]]=property3528(eastRecord).collider
 }
 if(key==='0,-4'){
    assert.deepEqual(collision[0],courtTie.frozenCollider)
    assert.deepEqual(old[0].filter(([id,x,,z])=>id===41&&x===124.9&&z===-474.8),[courtTie.frozenInstance])
    collision[0]=property3531(courtRecords[0]).collider
 }
 for(const box of wildProps.get(key)||[]){
    assert(geo.nearest(box[0],box[1]).d>3.25,'school object in lane')
    collision.push(box)
 }
 const board=formerBoards.get(key)
 if(board){
   assert.deepEqual(old[2].map(r=>r[0]),[board+' RESERVOIR',board+' RESERVOIR'])
   assert.equal(oldMesh.length,108*24);assert.equal(mesh.length,0)
   formerBoards.delete(key)
 }
 const signs=board||key===college.core?[]:key==='-19,24'?old[2].filter(a=>a[0]!=='HAMPSHIRE MALL'):key==='-2,-20'?old[2].filter(a=>a[0]!=='PUFFER’S POND'):old[2]
 assert.deepEqual(current.slice(2),[school?[]:signs,old[3]],'changed street or sign in '+key)
 if(key==='4,7')collision=replaceBoxes(collision)
 if(key==='3,11'){
   assert.equal(collision.length,23)
   const preserved=collision.filter((_,i)=>i!==3&&i!==9)
   collision=junctionBoxes(collision)
   assert.deepEqual(collision.slice(0,preserved.length),preserved,'Unrelated South Whitney footprints')
   assert.deepEqual(current[1],collision,'Junction home collision records')
 }
 assert.deepEqual(current[1].slice(0,collision.length),collision,'changed address in '+key)
 const props=current[1].slice(collision.length)
 if(key==='4,7')assert.deepEqual(props.splice(-4),whitneySolids(),'Whitney supports')
 if(key==='3,10'){
    const supports=junctionSolids(key)
    assert.equal(supports.length,4)
    assert.equal(props.length,6)
    assert.deepEqual(props.splice(-4),supports,'Main and North Whitney utility supports')
 }
 if(key==='0,1'){
    assert.deepEqual(props.splice(-3),[
      [11.27,196.49,.28,.28,0,[]],[60.965,201.072,.26,.26,0,[]],
      [85.55,187.98,.28,.28,0,[]]
    ],'Strong Street utility supports')
 }
 if(key==='0,-3'){
    const rails=siteSolids3515(groveRecord)
    assert.equal(rails.length,36)
    assert.deepEqual(props.splice(-36),rails)
 }
 if(key==='1,-4'){
    const additions=[...siteSolids3528(eastRecord),...contextSolids(fixture)]
    assert.equal(additions.length,38)
    assert.deepEqual(props.splice(-38),additions)
 }
 if(key==='0,-4'){
    const garden=gardenSolids(courtFeatures)
    assert.equal(garden.length,3)
    assert.deepEqual(props.splice(-garden.length),garden)
    const rails=siteSolids(courtRecords[0],courtTie)
    assert.equal(rails.length,24)
    assert.deepEqual(props.splice(-rails.length),rails)
 }
 if(key==='-4,10'){
    const amity=props.splice(-6)
    const slots=[-4.32,-1.4,1.4,4.32].map(x=>[22.785,-13.51-x,.25,.25])
    slots.push([-14.5,-8.4,10.31,10.12],[15.06,-13.51,11.43,9.46])
    assert.equal(amity.length,slots.length)
    for(let k=0;k<slots.length;k++){
       const [x,z,w,d,a,p]=amity[k], [u,v,W,D]=slots[k]
       assert.deepEqual([w,d,a,p],[W,D,-.038,[]])
       assert(Math.hypot(x+484.35-u*Math.cos(a)+v*Math.sin(a),z-1550.35-u*Math.sin(a)-v*Math.cos(a))<.001)
       assert(geo.nearest(x,z).d>3.25,'Jones Library obstacle in lane')
    }
 }
 for(const [x,z,w,d,a,p]of props){
    const loc=[x,z].join()
    if(barriers.has(loc)){
       assert.deepEqual([x,z,w,d,a,p],barriers.get(loc))
       barriers.delete(loc)
       continue
    }
    if(solids.has(loc)){
       const [id,type]=solids.get(loc)
       const dims=type==='LIGHT'?[.575,.575]:type==='ELEC_BOX'?(id%3===0?[1.47,1.037]:[1.042,.845]):[.338,.338]
       assert.deepEqual([w,d,p],[...dims,[]])
       assert(Number.isFinite(a)&&key===[Math.floor(x/144),Math.floor(z/144)].join())
       solids.delete(loc)
       continue
    }
    assert(site,'unexpected obstacle outside mall site')
    if(p.length)assert(hadleyWings.some(poly=>poly.length===p.length&&p.every((v,j)=>Math.abs(v-poly[j])<.0001)))
    else if(d>1){
       const [u,v]=local(x,z)
       assert(Math.hypot(u-177.1,v+164.6)<.005&&d===7.26&&w===.83)
    }else assert(onLot(x,z)&&w===d&&(w===.58||w===.73))
    mallObstacles++
 }
 if(!ground.equals(terrain)){
  const cell=geo.cell(cx,cz)
  const lines=schoolyardLines(key,cell.lines.filter(l=>widths.has(l.path)),map)
  const islands=Array.from({length:288},(_,i)=>islandRows.get(cz*288+i)).some(row=>row?.some(([l,h])=>l<=(cx+1)*144&&h>=cx*144))
  assert(quad.quadCells.has(key)||islands||key===commonCell||college.cells.has(key)||lines.length||layers||site||homeLots.has(key)||['-4,-20','-2,-21'].includes(key),'ground cover changed '+key)
  editedTiles++
  if(lines.some(l=>l.name==='Cherry Lane'))cherryTiles++
  for(let k=0;k<ground.length;k+=4){
   assert(ground[k+3]===terrain[k+3],'changed NOAA classification')
   if(key==='4,-8'&&southCut.has(k/4)){
     assert(ground[k]===86&&ground[k+1]===86&&ground[k+2]===101,'south return pavement material')
     southCut.delete(k/4)
     changedPixels++
     continue
   }
   if(ground[k]===terrain[k]&&ground[k+1]===terrain[k+1]&&ground[k+2]===terrain[k+2])continue
   const x=cx*144+(k/4%288+.5)/2,z=cz*144+(Math.floor(k/4/288)+.5)/2
   changedPixels++
   if(key==='-4,10'){
     const u=Math.abs((x+484.35)*Math.cos(.038)-(z-1550.35)*Math.sin(.038))
     const v=(x+484.35)*Math.sin(.038)+(z-1550.35)*Math.cos(.038)
     const tint=u<1.11&&v>1.46&&v<18.36?[171,165,151]:u>1.2&&u<18.02&&v>1&&v<17.99?[111,139,67]:null
     if(tint){assert.deepEqual([...ground.subarray(k,k+3)],tint);continue}
   }
   const link=schoolPath.schoolColor(key,k/4,terrain[k],terrain[k+1],terrain[k+2])
   if(link&&ground[k]===link[0]&&ground[k+1]===link[1]&&ground[k+2]===link[2])continue
   if(quad.quadCells.has(key)&&quad.surface(key,k/4)){
      const rgb=quad.surface(key,k/4)
      assert(ground[k]===rgb[0]&&ground[k+1]===rgb[1]&&ground[k+2]===rgb[2])
      continue
   }
   if(islands&&terrain[k]===56&&terrain[k+1]===152&&terrain[k+2]===167){
       assert(ground[k]===146&&ground[k+1]===155&&ground[k+2]===67,'unexpected island surface')
       assert(islandRows.get(Math.floor(z*2))?.some(([l,h])=>x>=l&&x<=h),'land outside inner water ring '+[x,z])
       if(extraIslandPixels.has(key))extraIslandPixels.set(key,extraIslandPixels.get(key)+1)
       else recovered++
       continue
   }
   if(college.cells.has(key)&&college.lawn(x,z)&&ground[k]===111&&ground[k+1]===139&&ground[k+2]===67)continue
   if(pavement(x,z)||key===rotaryCell&&rotaryPaved(x,z)){
      assert.deepEqual([...ground.subarray(k,k+3)],[89,86,101])
      continue
   }
   const junction=pineReturn(key,x,z)?'asphalt':key===commonCell?commonAt(x,z):junctionSurface(key,x,z)
   if(junction==='lawn'&&ground[k]===111&&ground[k+1]===139&&ground[k+2]===67)continue
   if(junction==='asphalt'&&ground[k]===89&&ground[k+1]===86&&ground[k+2]===101)continue
   // Only the traced arcs and their narrow lawn strips can extend
   // beyond the two straight approaches. Keep the old radius everywhere else.
   if(key==='1,-10'||key==='1,-9'||key==='3,-8'){
      if(ground[k]===86&&ground[k+1]===86&&ground[k+2]===101&&
          returns.some(r=>inArc(x,z,r.polygon)))continue
      if(ground[k]===111&&ground[k+1]===139&&ground[k+2]===67&&
          returns.some(r=>inArc(x,z,r.outside)))continue
   }
   if(onTrail(x,z))continue
   if(key==='2,5'&&schoolApron(x,z)){
      assert(ground[k]===89&&ground[k+1]===86&&ground[k+2]===101,'school driveway pavement')
      continue
   }
   if(key==='2,5'&&schoolVerge(x,z)){
      assert(ground[k]===111&&ground[k+1]===139&&ground[k+2]===67,'school verge')
      continue
   }
   if(homeLots.get(key)?.some(h=>h.village===0&&forecourtPoint(h,x,z))){
      assert(ground[k]===89&&ground[k+1]===86&&ground[k+2]===101,'market pavement')
      continue
   }
   if(site&&onLot(x,z)){
      assert(ground[k]===89&&ground[k+1]===86&&ground[k+2]===101,'parking surface')
      continue
   }
   const rgb=layers&&schoolColor(layers,x,z)
   if(rgb){
     assert(rgb.every((v,i)=>v===ground[k+i]),'school pavement differs from plan')
     continue
   }
   if(yard.every((v,i)=>ground[k+i]===v)&&((homeLots.has(key)&&gardenAt(key,x,z))||(loopCells.has(key)&&loopGarden(x,z)))){
     if(terrain[k]===146&&terrain[k+1]===155&&terrain[k+2]===67)continue
   }
   // Only measured bays and the Boltwood Walk return can extend
   // past the generic road radius. Keep the 17 cm bedding under granite.
   const northBay=x> -308&&x< -215&&z>1571&&z<1578&&
      z>=mainEdge(x,-1)-.17&&z<mainEdge(x,-1)+(x> -280&&x< -265?3:1.85)
   const southLip=x> -319.35&&x< -304&&z>1590&&z<1592.3&&
      z>=mainEdge(x,1)&&z<=mainEdge(x,1)+.17
   if(northBay||southLip){
      assert(ground[k]>=75&&ground[k]<=89&&ground[k+1]===86&&ground[k+2]===101,'Main curb strip material')
      continue
   }
   assert(lines.some(l=>{
      if(x<Math.min(l.a.x,l.b.x)-11||x>Math.max(l.a.x,l.b.x)+11||
         z<Math.min(l.a.z,l.b.z)-11||z>Math.max(l.a.z,l.b.z)+11)return false
      const q=project(x,z,l.a,l.b)
      const radius=l.name==='Cherry Lane'?5.1:Math.max(roadWidth(l.t)*.5,curbRadius(l,q))+.83
      return q.d<radius
   }),'terrain edited beyond pavement at '+[x,z])
  }
 }
 const [i,j]=key.split(',').map(Number)
 const center=i>=-5&&i<=-2&&j>=8&&j<=13
 if(key==='-20,24'||key==='-19,24'){
  // Retain every fixed triangle outside the three replacement structures.
  let v=0
  for(let n=0;n<oldMesh.length/2;n+=36){
     const [u,z]=local(oldMesh.readFloatLE(n),oldMesh.readFloatLE(n+8))
     if(z>=-196){
       assert((Math.abs(u+22)<23&&Math.abs(z+123)<26)||(Math.abs(u-107)<19&&Math.abs(z+157)<14)||key==='-19,24')
       continue
     }
     for(let b of [0,.5])assert(mesh.subarray(mesh.length*b+v,mesh.length*b+v+36).equals(oldMesh.subarray(oldMesh.length*b+n,oldMesh.length*b+n+36)))
     v+=36
  }
 }else if(key==='-2,-20'){
   let keep=0,moved=0
   for(let n=0;n<oldMesh.length/2;n+=36){
     const x=oldMesh.readFloatLE(n),z=oldMesh.readFloatLE(n+8)
     if(z>=-2859&&z< -2840)continue
     if(z>=-2863&&z< -2861&&Math.abs(x+167)<1.5){
       moved++
       for(let j=0;j<36;j+=12){
         assert(Math.abs(mesh.readFloatLE(keep+j)-oldMesh.readFloatLE(n+j)-5.4)<.001)
         assert(mesh.readFloatLE(keep+j+8)===oldMesh.readFloatLE(n+j+8))
       }
     }else assert(mesh.subarray(keep,keep+36).equals(oldMesh.subarray(n,n+36)))
     assert(mesh.subarray(mesh.length/2+keep,mesh.length/2+keep+36).equals(oldMesh.subarray(oldMesh.length/2+n,oldMesh.length/2+n+36)))
     keep+=36
   }
   assert.equal(moved,120)
   assert.equal(keep,oldMesh.length/2-408*36)
 }else if(key===college.core){
  assert.equal(oldMesh.length,6340*72)
  assert.deepEqual(old[1].map(r=>r.slice(0,2)),[college.chap,college.lib])
  assert.equal(mesh.length,0)
 }else if(quad.quadCells.has(key)){
   const retained=quad.retain(key,oldMesh,old[1])
   for(let q of [0,.5]){
      assert(mesh.subarray(mesh.length*q,mesh.length*q+retained.length/2).equals(retained.subarray(retained.length*q,retained.length*q+retained.length/2)))
   }
   assert.deepEqual(current[0].slice(-quad.quadCells.get(key).trees.length),quad.quadCells.get(key).trees)
 }else if(key==='0,1'){
   // The complete original fixed layer here is the bus across road
   // 2277. Confirm that exact source and reject even a recolored remnant.
   assert.equal(oldMesh.length,1012*72)
   assert.equal(createHash('sha256').update(oldMesh).digest('hex'),
     'd3dd9a53b25ac503d715a93475beac4b9a4afd19ae5cef637298f584911f16fc')
   assert(mesh.length>oldMesh.length&&mesh.length%72===0)
   const bus=new Set()
   for(let k=0;k<oldMesh.length/2;k+=36)bus.add(oldMesh.toString('base64',k,k+36))
   for(let k=0;k<mesh.length/2;k+=36)
     assert(!bus.has(mesh.toString('base64',k,k+36)),'residual Wildwood bus face')
 }else if(!center&&!school&&!board){
  assert(mesh.subarray(0,oldMesh.length/2).equals(oldMesh.subarray(0,oldMesh.length/2)))
  assert(mesh.subarray(mesh.length/2,mesh.length/2+oldMesh.length/2).equals(oldMesh.subarray(oldMesh.length/2)))
 }else if(center){
  assert(!current[0].some(([id])=>id>=40&&id<=43))
  blocks+=old[1].filter(r=>r[5].length).length
 }
 let kept=old[0].filter(([id,x,,z])=>!(key==='0,-3'&&id===41&&x===141.8&&z===-406.5)&&!(key==='0,-4'&&id===41&&x===124.9&&z===-474.8)&&!(key==='1,-4'&&id===41&&x===152.4&&z===-461.4)&&!former(x,z)&&!replacedInstance(id,x,z)&&!(key===artsCell&&x===arts[0]&&z===arts[1])&&!replaced.has([x,z].join())&&!(id>=24&&id<=43&&homeAt.has([x,z].join()))&&
     (id<40||(!center&&!(x===-12.8&&z===-987.5)&&!(x===.5&&z===-880))))
 kept=kept.map(row=>fitEntrance(row,geo))
 if(key==='4,7')kept=keepOtherKits(kept)
 if(key==='3,11'){
    assert.equal(kept.length,23)
    assert.deepEqual([kept[3],kept[9]],[[26,549.5,-29.01,1611.5,1.497,1.631,1,.827],
                    [61,506.6,-27.33,1607.2,1.671,1.381,1,1.527]])
    const preserved=kept.filter((_,i)=>i!==3&&i!==9)
    kept=junctionKits(kept)
    assert.deepEqual(kept,preserved,'Unexpected removed South Whitney home')
    assert.deepEqual(current[0],kept,'Unexpected South Whitney instance')
 }
 if(key==='3,10')assert.deepEqual(current[0],kept,'Unexpected North Whitney instance')
 assert.deepEqual(current[0].slice(0,kept.length),kept)
 const planted=[...(gardens.get(key)||[])]
 if(key==='1,-4'){
    assert.equal(checkCars3528(current[0]).size,5)
    planted.push(...contextPlants(fixture),...parkedEast())
 }
 const end=current[0].length-planted.length
 assert.deepEqual(current[0].slice(end),planted)
 const parkRows=key===parkCell?checkParkCars(current[0]):null
 for(const row of current[0].slice(kept.length,end)){
  if(parkRows?.has(row)){parkOccupancy++;continue}
  const [id,x,y,z,yaw]=row
  if(id<24){
    assert(id>=6)
    trees++
    assert(!(x> -335&&x< -316&&z>1595&&z<1617),'tower blocked')
  }else{
    assert(id>=44&&id<=49)
    const candidate=candidates.get([x,z].join())
    if(candidate!==undefined){
       assert(Math.abs(Math.sin(yaw-candidate))<.017,'not aligned with surveyed row')
       assert.equal(key,[Math.floor(x/144),Math.floor(z/144)].join())
       assert(Math.abs(y-height(x,z)-.012)<.001,'bay seat height')
       assert(geo.local(x,z).lines.every(line=>{
          const q=project(x,z,line.a,line.b)
          return q.d>=lineWidth(line,q)*.5+1.02
       }),'bay too close to travel lane')
       counts.add(id);parked++
       continue
    }
    const bay=key===commonCell&&commonParking.find(c=>c.id===id&&c.z===z&&c.x===x)
    if(bay){
      const q=geo.nearest(x,z,1,'Boltwood Avenue')
      assert(q&&q.d>3.1&&q.d<curbRadius(q,q)-1.08&&Math.cos(yaw)<-.99,'Boltwood parking clearance')
      assert(Math.abs(z-1639.6)>5&&z>1625.5&&z<1676)
      continue
    }
    const main=mainBays.find(b=>b.id===id&&x===b.x&&z===b.z)
    if(main){
      const p=geo.nearest(x,z,1,'Main Street')
      assert(p.d>curbRadius(p,p)+1.57&&Math.abs(yaw-main.angle+Math.PI/2)<.001)
      assert(town.parking.some(([key,u,v])=>key===main.key&&u===x&&v===z))
      continue
    }
    const slot=mainSpaces.find(s=>s.model===id&&x===s.x&&z===s.z)
    if(slot){
       const [,u,v]=town.parking.find(r=>r[0]===slot.id)
       assert(!mainParked.has(slot.id)&&Math.hypot(u-x,v-z)<1.25,'mismatched town parking bay')
       mainParked.add(slot.id)
       assert.equal(key,[Math.floor(x/144),Math.floor(z/144)].join())
       const curb=mainEdge(x,slot.side),lane=rules.mainGuide[Math.round(x)+399][slot.side<0?1:2]
       assert(Math.abs(y-height(x,z)-.015)<.001&&Math.abs(yaw-slot.side*Math.PI/2-slot.yaw)<.001)
       assert((curb-z)*slot.side>1.24&&(z-lane)*slot.side>2.79,'Main Street parked clearance')
       continue
    }
    const street=rules.stalls.find(a=>Math.hypot(a.x-x,a.z-z)<.001)
    if(street){
      parallel++
      const pt=town.parking.find(a=>a[0]===street.key)
      assert(pt&&Math.hypot(pt[1]-x,pt[2]-z)<2.501)
      const q=geo.nearest(x,z,1,street.name)
      assert(q.d>6.3&&q.d<curbRadius(q,q)-1.2)
      assert(Math.cos(yaw-Math.atan2(street.u,-street.v))>.999)
      continue
    }
    const shop=homeLots.get(key)?.find(h=>h.village===0)
    if(shop&&marketCar(shop)[1]===x){
      assert.deepEqual([id,x,y,z,yaw],marketCar(shop).slice(0,5))
      assert(forecourtPoint(shop,x,z))
      continue // Actual rotated car bounds tested by check-village.
    }
    const inDrive=yardParking.some(([kind,u,v])=>kind===id&&Math.hypot(u-x,v-z)<.001)
    if(inDrive)assert(geo.nearest(x,z,1,'Chestnut Street').d>9,'parking outside home lot')
    const inApproach=pineCars.some(([kind,u,v])=>kind===id&&Math.hypot(u-x,v-z)<.001)
    if(inApproach)assert(geo.nearest(x,z,1).d>9,'parking outside pond approach lot')
    const atHome=drivewayCars.some(([kind,u,,v,a])=>kind===id&&Math.hypot(x-u,z-v)<.001&&Math.abs(a-yaw)<.0001)
    if(atHome)assert(geo.nearest(x,z,1).d>9,'parked outside residential driveway')
    assert(atHome||inApproach||inDrive||onLot(x,z)||lots.some(p=>inside(x,z,p)),'outside parking lot')
    counts.add(id);parked++
    for(const road of geo.local(x,z).lines){
      const q=project(x,z,road.a,road.b)
      assert(q.d>=curbRadius(road,q)+3.599,'parked car in travel lane')
    }
  }
 }
 const f=new Float32Array(mesh.buffer.slice(mesh.byteOffset,mesh.byteOffset+mesh.length))
 for(let k=0;k<f.length;k++)assert(Number.isFinite(f[k]),'bad vertex in '+key)
 if(key==='-1,-7'||key==='0,-7')for(let k=0;k<f.length/2;k+=3){
   if(f[k]>-37&&f[k]<0&&f[k+2]>-1009&&f[k+2]<-961&&f[k+1]>15)civic[0]++
   if(f[k]>-28&&f[k]<17&&f[k+2]>-911&&f[k+2]<-848&&f[k+1]>17)civic[1]++
 }
 if(key==='-3,11')for(let k=0;k<f.length/2;k+=3){
   if(f[k]>-322&&f[k]<-308&&f[k+2]>1597&&f[k+2]<1606&&f[k+1]>17)tower++
 }
}
assert.equal(mainParked.size,26)
assert.equal(parkOccupancy,6)
console.log('Verified Village Park ground texels',parkGroundComplete())
assert.equal(formerBoards.size,0)
assert.equal(recovered,30124644,'island pixels')
assert.deepEqual([...extraIslandPixels.values()],[579,562,555],'island fragments in northern cells')
console.log('Island land cover restored, retaining NOAA classifications',recovered,[...extraIslandPixels])
assert.equal(mallObstacles,42)
assert.equal(blocks,100)
assert.equal(schools,4)
assert(tower>1000&&counts.size===6&&trees>700&&parked>500)
assert(bridges.ways.every(w=>survey.wayIds.includes(w)))
assert(civic.every(n=>n>1000))
assert(parallel>30&&widths.size>450)
assert(cherryTiles>4)
assert.equal(southCut.size,0,'missing surveyed Cherry south return pixels')
assert.equal(rampPages.size,0,'missing Wildwood driveway page')
assert.equal(junctionPages.size,0,'missing Junction scenery page')
assert(wildwoodChecked,'missing surveyed Wildwood west bend')
console.log({changed,editedTiles,changedPixels,parallel,cherryTiles,blocks,towerVertices:tower,trees,parked,profiles:widths.size,civic})

assert.equal(barriers.size,0,'missing rail collision')
assert.equal(solids.size,0,'missing street fixtures')
