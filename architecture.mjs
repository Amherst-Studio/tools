import {ridgeBorder} from './field/ridge/border.mjs'
import {ridgeGarden} from './field/ridge/garden.mjs'
import {ridgeLotBytes} from './field/ridge/lot-lod.mjs'
import {ridgeRoofBytes} from './field/ridge/far.mjs'
import {westWalk} from './wildwood/connector.mjs'
import {westGround} from './wildwood/west-ground.mjs'
import {westPad} from './wildwood/pad.mjs'
import {wildwoodLink} from './wildwood-island.mjs'
import {wildwoodCut} from './wildwood-cut.mjs'
import {withoutWildwoodBus} from './wildwood/legacy-bus.mjs'
import * as schoolPath from './schoolpath-plan.mjs'
import {strongPoles,supportSolids} from './field/strong/supports.mjs'
import {whitneyApron} from './field/whitney/apron.mjs'
import {junctionApron,junctionVerge} from './field/junction/apron.mjs'
import {junctionSolids,junctionPoles} from './field/junction/supports.mjs'
import {junctionRoofBytes} from './field/junction/far.mjs'
import {junctionHomeBytes} from './field/junction/entry/far.mjs'
import {junctionWalkBytes} from './field/junction/walk-lod.mjs'
import {installJunctionHomes} from './field/junction/entry/site.mjs'
import {whitneyVerge} from './field/whitney/edge.mjs'
import {whitneyPoles,whitneySolids} from './field/whitney/supports.mjs'
import {whitneyRoofBytes} from './field/whitney/entry/far.mjs'
import {installHomes} from './field/whitney/entry/site.mjs'
import {strongApron} from './field/strong/apron.mjs'
import {applyApron as fitWildwoodDrive} from './field/crossing/apron.mjs'
import * as quad from './quad-site.mjs'
import {waterTile,shoreTile} from './water-tiles.mjs'
import {landmarksAtTriangle} from './kendrick.mjs'
import {triangleSurface} from './triangle-plan.mjs'
import {flaredSurface} from './market.mjs'
import {parkSurface} from './park-asphalt.mjs'
import {parkClear,parkProtect} from './park-clear.mjs'
import {accessSurface} from './park/access.mjs'
import {exitMask} from './next-court/exit-mask.mjs'
import {exitCap} from './next-court/cap.mjs'
import {accessMesh} from './park/access-mesh.mjs'
import {commonSurface} from './common.mjs'
import {artsCell,arts,footprints as artsBases} from './bromery.mjs'
import * as college from './college-site.mjs'
import {loopCells,loopBoxes,loopGarden,loopSites} from './loop-sites.mjs'
import {fitCherryContacts} from './homeward/porch-contact.mjs'
import {planFor} from './home-plan.mjs'
import {pineSurface} from './pine-corners.mjs'
import {applyApron} from './chestnut-corners.mjs'
import {applyFlares,stationSurface} from './avenue-corners.mjs'
// Replace commercial shells without disturbing survey, road or collision data.
// Site-specific models cover Town Hall and two East Pleasant landmarks.
// Roof returns constrain selected heights. Store bays remain interpretive.
import {readFileSync as read, writeFileSync as write} from 'node:fs'
import {deflateSync,inflateSync} from 'node:zlib'
import {createCanvas} from '@napi-rs/canvas'
import * as T from 'three'
import {groves} from './pleasant-groves.mjs'
import {install as installFixtures} from './cushman-streets.mjs'
import {fitEntrance} from './stoops.mjs'
import {Model} from '../src/models.js'
import {extension} from './next-court/extension.mjs'
import {groveInstaller} from './exit-court/install.mjs'
import {installEast} from './next-court/install.mjs'
import {installCourt} from './court/assemble.mjs'
import {district} from './hadley.mjs'
import {landmarks} from '../src/landmarks.js'
import {dressChestnut} from './chestnut-homes.mjs'
import streets,{geo as region} from './streetscape.mjs'
import outerWild from '../src/wildwood-outer.json' with {type:'json'}
import parkingWild from '../src/wildwood-parking.json' with {type:'json'}
import {wildwoodGround} from './wildwood-ground.mjs'
import {stamp as stampVerge,protectWalk,saveMargins} from './curb-margins.mjs'
import {house,texture} from '../src/scenery.js'
import {width,roadProfiles} from './widths.mjs'
import {random} from '../src/geo.js'
import {terrain} from './terrain.mjs'
import {mainSurface} from './main-plan.mjs'
import {finish} from './pavement-finish.mjs'
import {parkedVehicle} from './fleet.mjs'
import {parkCars,parkCell} from './park-cars.mjs'
import {northFire,umass} from './eastman.mjs'
import {branchCell,mountBranch,buildBranch} from './montague.mjs'
import {hall} from './town-hall.mjs'
import {belfry} from './belfry.mjs'
import {jones,jonesGround,writeJonesRoof,libraryCell,isJones} from './jones.mjs'
import gardens from './school-gardens.mjs'
import {schoolFrame,wildProps,schoolStops,schoolSurfaces,applySchoolSurface,schoolTile} from './school-sites.mjs'
import {districtFront} from './district.mjs'
import {frontage} from './shared-shops.mjs'
import {roofline} from './roofline.mjs'
import {onFrontage} from './frontage-surfaces.mjs'
import {homeTiles,homeAt,transformHomes,lots,gardensAt} from './house-sites.mjs'
import {yardTiles,onPaving,frontBeds,overheadBay,accents,totals as yardSummary} from './gable-gardens.mjs'
import {railCells,railway} from './railroad.mjs'
import {houseMesh} from './hillside.mjs'
import {siteMesh,blueWall,marketCar,marketGround} from './village.mjs'
import {paveSouthReturn} from './cherry-throat.mjs'
import {sweepCorners} from './cherry-corners.mjs'
import hedges from './hillside-verges.mjs'
import map,{centredRoutes} from './map-native.mjs'
import mill from '../Unity/Assets/Resources/MillSurvey.json' with {type:'json'}
globalThis.document={createElement:()=>createCanvas(32,32)}
const src='native/data/',dest='Unity/Assets/StreamingAssets/Amherst/'
const u32=n=>{const b=Buffer.alloc(4);b.writeUInt32LE(n);return b}
function pack(m){
 if(m.pos.length!==m.col.length||m.pos.some(x=>!Number.isFinite(x)))throw Error('bad point')
 const f=new Float32Array(m.pos.length*2)
 f.set(m.pos);f.set(m.col,m.pos.length)
 return Buffer.from(f.buffer)
}
const hadley=district(region,pack,u32)
const lookup=new Map(map.buildings.map(b=>[b[0]+','+b[1],b]))
const [cherryName,,cherryLoop]=map.roads.filter(r=>r[1]>=0)[717]
if(cherryName!=='Cherry Lane')throw Error('Review south return route')
const index=JSON.parse(read(src+'index.bin')),world=read(src+'world.bin'),slices=[]
let bytes=0,blocks=0,buildings=0,halls=0,eastman=0
// The far model keeps the exact roof and wall vertices per streaming cell.
// Each instance drops out in the same frame its corresponding tile appears.
const silhouettes=[u32(homeAt.size),Buffer.from(Float32Array.from([...homeAt.values()].flatMap(h=>[h.x,h.z])).buffer)]
function distant(key,site){
 const m=new Model()
 const paint=['#d1a06c','#a3b5a4','#9fa8b1','#d6ccae']
 for(let i=0;i<site.col.length;i+=9){
   if(site.col[i]!==-1)continue
   const k=site.col[i+1]*4|0,j=site.col[i+2]*4
   const swatch=site.col[i+1]===blueWall?'#2c5796':j%1<.5?'#4d4947':j<1&&k===3?'#c7d5ca':paint[k]
   const point=n=>site.pos.slice(i+n*3,i+n*3+3)
   m.tri(point(0),point(1),point(2),swatch)
 }
 const body=pack(m)
 silhouettes.push(Buffer.from(Int32Array.from(key.split(',').map(Number)).buffer),u32(body.length),body)
}
installFixtures()
const grove=groveInstaller()
for(const [key,[pos,len,size]] of Object.entries(index)){
 const [i,j]=key.split(',').map(Number)
 let chunk=world.subarray(pos,pos+len),rawLength=size
 const center=i>=-5&&i<=-2&&j>=8&&j<=13
 const street=streets.get(key)
 const cell=region.cell(i,j)
 const repaint=[...cell.roads].some(r=>roadProfiles.has(r[2]))||key==='-2,-21'||key==='-4,-20'
 const civic=key==='-1,-7'||key==='0,-7'
 const southBeach=key==='-2,-20'
 if(key==='3,10'||key==='3,11'||key==='0,-3'||key==='1,-3'||key==='1,-4'||key===parkCell||key===branchCell||quad.quadCells.has(key)||waterTile(key)||college.cells.has(key)||loopCells.has(key)||southBeach||hadley.cells.has(key)||center||street||repaint||civic||lots.has(key)||yardTiles.has(key)||railCells.has(key)||hedges.has(key)||gardens.has(key)||wildProps.has(key)||schoolSurfaces.has(key)||key==="1,7"||key==="2,4"){
  const raw=inflateSync(chunk),at=4+raw.readUInt32LE()
  const meta=JSON.parse(raw.subarray(4,at)),m=new Model()
  const school=schoolTile(key,meta)
  if(school)meta[2]=[]
  if(wildProps.has(key))meta[1].push(...wildProps.get(key))
  if(center){
  meta[0]=meta[0].filter(r=>r[0]<40)
  for(let [x,z,,,,p] of meta[1]){
   if(!p?.length)continue
   let b=lookup.get(x+','+z)
   if(!b)throw Error('missing building '+[x,z])
   if(b[6]==='Amherst Town Hall'){hall(m);halls++;continue}
   if(isJones(b)){jones(m);m.frame();continue}
   const seed=Math.round(x*13+z*49)
   const {levels,height}=roofline(x,z,b[5])
   if(!districtFront(m,b,terrain(x,z)+height))frontage(m,p,terrain(x,z),levels,seed,false,height,[x,z].join())
   buildings++
  }
  landmarks(m,new T.Group(),{i,j},terrain,false,true)
  }
  const site=new Model()
  accessMesh(key,site)
  transformHomes(key,meta)
  landmarksAtTriangle(key,meta,site)
  if(j>=4&&j<=6&&i>=-2&&i<=3)dressChestnut(site,meta[0],region)
  if(j<=-16&&j>=-23&&i>=-9&&i<=4)dressChestnut(site,meta[0],region,true)
  if(loopCells.has(key))meta[1]=meta[1].flatMap(loopBoxes)
  if(key==='4,-8')fitCherryContacts(meta,planFor)
  for(const house of homeTiles.get(key)||[]){
    const shrubs=[]
    if(house.village!==undefined){
      siteMesh(site,house,shrubs)
      if(house.village===0)meta[0].push(marketCar(house))
      meta[0].push(...shrubs.filter(([,x,,z])=>!onPaving(x,z,.68)))
      continue
    }
    const front=houseMesh(site,house,shrubs,null,house.infill?overheadBay:null)
    if(house.infill||house.drive?.surveyed)frontBeds(site,house,front)
    if(house.townStructure===4623){ridgeBorder(site);ridgeGarden(site)}
    meta[0].push(...shrubs.filter(([,x,,z])=>!house.infill||!onPaving(x,z,.68)))
  }
  const corridor=railCells.get(key)
  if(corridor)meta[1].push(...corridor.solids)
  const yard=yardTiles.get(key)
  if(yard){
    meta[0].push(...yard.plants)
    meta[1].push(...yard.solids)
  }
  if(homeTiles.has(key))distant(key,site)
  if(civic){
    meta[0]=meta[0].filter(([model,x,,z])=>{
       if(model<40)return true
       const b=lookup.get(x+','+z)
       if(b?.[6]==='Amherst Fire Department')northFire(site,b)
       else if(b?.[6]==='University of Massachusetts Police Department')umass(site,b)
       else return true
       eastman++;return false
    })
  }
  if(key===branchCell)mountBranch(site,meta)
  meta[0]=meta[0].map(row=>fitEntrance(row,region))
  if(groves.has(key))meta[0].push(...groves.get(key))
  if(street)meta[0].push(...street.instances)
  if(street?.solids)meta[1].push(...street.solids)
  if(hedges.has(key)){
    const {trees,solids}=hedges.get(key)
    meta[0].push(...trees)
    meta[1].push(...solids)
  }
  if(key===parkCell)meta[0].push(...parkCars())
  if(gardens.has(key))meta[0].push(...gardens.get(key))
  if(i>=-1&&i<=4&&j>=-12&&j<=-7)meta[0]=meta[0].filter(([kind,x,,z])=>
    kind<6||kind>=24||!onFrontage(x,z,kind<9?.55:1.26))
  let original=school?Buffer.alloc(0):center?pack(m):raw.subarray(at+288*288*4)
  if(key==='0,1')original=withoutWildwoodBus(key,original)
  if(quad.quadCells.has(key)){
    original=quad.retain(key,original,JSON.parse(raw.subarray(4,at))[1])
    quad.model(key,site,meta)
  }
  if(key===artsCell){
    if(original.length||meta[1].length!==1||meta[0].length!==1||meta[0][0][1]!==arts[0])throw Error('Review Bromery source tile')
    meta[0]=[];meta[1]=artsBases
  }
  if(key===college.core){
    if(original.length!==6340*72 || meta[1].length!==2 || meta[2].some(row=>row[0]!=='UMASS AMHERST'))throw Error('Review UMass campus source cell')
    original=Buffer.alloc(0)
    meta[1]=college.solids
    meta[2]=[]
  }
  if(southBeach){
    // Replace the old 34 sign/fence boxes. Move the bench which would
    // otherwise straddle the measured path, preserving the other props.
    const keep=[],colors=[],half=original.length/2
    for(let k=0;k<half;k+=36){
      const z=original.readFloatLE(k+8)
      if(z>=-2859&&z< -2840)continue
      if(z>=-2863&&z< -2861&&Math.abs(original.readFloatLE(k)+167)<1.5){
        for(let i=k;i<k+36;i+=12){
          original.writeFloatLE(original.readFloatLE(i)+5.4,i)
          original.writeFloatLE(original.readFloatLE(i+4)+terrain(-161.6,-2862)-terrain(-167,-2862),i+4)
        }
      }
      keep.push(original.subarray(k,k+36));colors.push(original.subarray(half+k,half+k+36))
    }
    if(half/36-keep.length!==408)throw Error('Review State Street entrance geometry')
    original=Buffer.concat([...keep,...colors])
    meta[2]=meta[2].filter(row=>row[0]!=='PUFFER’S POND')
  }
  const verge=street?pack(street.mesh):Buffer.alloc(0)
  const east=pack(site)
  const shoulder=hedges.has(key)?pack(hedges.get(key).mesh):Buffer.alloc(0)
  let pixels=raw.subarray(at,at+288*288*4)
  if(repaint){
    const [canvas,ctx]=texture(cell,region,i*144,j*144,random(i*937711+j*32133),288,true,width,mill)
    const rgb=Buffer.from(ctx.getImageData(0,0,288,288).data)
    for(let n=3;n<rgb.length;n+=4)rgb[n]=pixels[n]
    finish(cell,rgb)
    pixels=rgb;canvas.width=canvas.height=1
  }
  if(waterTile(key))original=shoreTile(key,meta,pixels,original)
  applySchoolSurface(key,i,j,pixels)
  gardensAt(key,i,j,pixels)
  triangleSurface(key,pixels)
  for(const h of lots.get(key)||[])if(h.village===0)marketGround(h,i,j,pixels)
  sweepCorners(i,j,pixels)
  if(key==='4,-8')console.log('Cherry south return pixels',paveSouthReturn(key,pixels,cherryLoop))
  if(loopCells.has(key))for(let k=0;k<288*288;k++){
    const a=k*4
    if(pixels[a]!==146||pixels[a+1]!==155||pixels[a+2]!==67)continue
    if(loopGarden(i*144+(k%288+.5)/2,j*144+(Math.floor(k/288)+.5)/2))pixels.set([111,139,67],a)
  }
  applyApron(key,pixels)
  pineSurface(key,pixels)
  stationSurface(key,pixels)
  applyFlares(key,pixels)
  parkClear(key,pixels)
  parkSurface(key,pixels)
  accessSurface(key,pixels)
  exitMask(key,pixels)
  exitCap(key,pixels)
  commonSurface(key,pixels)
  mainSurface(key,pixels)
  flaredSurface(key,pixels)
  if(college.cells.has(key))college.cover(i,j,pixels)
  if(quad.quadCells.has(key))quad.cover(key,pixels)
  schoolPath.ground(key,pixels)
  fitWildwoodDrive(key,pixels)
  strongApron(key,pixels)
  whitneyApron(key,pixels)
  junctionApron(key,pixels)
  if(key===libraryCell)jonesGround(meta,pixels)
  const base=hadley.cells.has(key)?hadley.apply(key,meta,pixels,original):[original]
  const layers=[...base,verge,east,shoulder,...(yard?[pack(yard.mesh)]:[]),...(corridor?[pack(corridor.mesh)]:[])]
  if(key==='0,-4')layers.push(pack(installCourt(meta)))
  if(key==='1,-4')layers.push(pack(installEast(meta)))
  if(key==='1,-3'||key==='1,-4')layers.push(pack(extension(key)))
  if(key==='0,-3'||key==='1,-3')layers.push(pack(grove.install(key,meta)))
  if(key==='0,1'){
    layers.push(pack(wildwoodLink(new Model())),pack(wildwoodCut(new Model())))
    layers.push(pack(strongPoles()))
    meta[1].push(...supportSolids())
  }
  if(key==='3,10'){
    layers.push(pack(junctionPoles(key)))
    meta[1].push(...junctionSolids(key))
  }
  if(key==='3,11'){
    for(const patch of installJunctionHomes(meta)){
      for(let k=0;k<patch.col.length;k+=9)
        if(patch.col[k]===-6||patch.col[k]===-28)protectWalk(patch.pos,k)
      layers.push(pack(patch))
    }
  }
  if(key==='4,7'){
    for(const patch of installHomes(meta)){
      for(let k=0;k<patch.col.length;k+=9)
        if(patch.col[k]===-6||patch.col[k]===-28)protectWalk(patch.pos,k)
      layers.push(pack(patch))
    }
    layers.push(pack(whitneyPoles()))
    meta[1].push(...whitneySolids())
  }
  if(key==='0,2'){
    const frame=schoolFrame('wild')
    for(const part of [westPad,westWalk]){
      const patch=part(new Model(),frame)
      for(let k=0;k<patch.col.length;k+=9)
        if(patch.col[k]===-6||patch.col[k]===-32)protectWalk(patch.pos,k)
      layers.push(pack(patch))
    }
  }
  const geo=Buffer.concat([...layers.map(b=>b.subarray(0,b.length/2)),...layers.map(b=>b.subarray(b.length/2))])
  const tags=Buffer.from(JSON.stringify(meta))
  const data=Buffer.concat([u32(tags.length),tags,pixels,geo])
  chunk=deflateSync(data,{level:3});rawLength=data.length;blocks++
 }
 slices.push(chunk);index[key]=[bytes,chunk.length,rawLength];bytes+=chunk.length
}
grove.finish()
if(eastman!==2)throw Error('Missing East Pleasant landmark')
if(halls!==1)throw Error('expected 1 Town Hall')
const kit=read(src+'kit.bin'),items=[]
for(let at=0,id=0;at<kit.length;id++){
 const len=kit.readUInt32LE(at);at+=4
 let buf=kit.subarray(at,at+len);at+=len
 // A separate instanced garden at the true terrain elevation replaces
 // the hard-edged balls in the original browser kit.
 if(id>=24&&id<40){
  const j=id-24,m=new Model()
  house(m,[0,0,16,11,0,j<7?1:2,j===15?'175':j===14?'Homestead':''],new T.Group(),()=>0,random(41933*j+83),false)
  buf=pack(m)
 }
 if(id>=40&&id<=43){
  const m=new Model()
  frontage(m,[-12,-10,-12,10,12,10,12,-10],0,id-39,id*7543,true)
  buf=pack(m)
 }
 items.push(u32(buf.length),buf)
}
// Six separately modeled street silhouettes occupy the existing instance slots.
for(let i=0;i<6;i++){
 const body=pack(parkedVehicle(i))
 items.push(u32(body.length),body)
}
// Slots 50..63 share the siding/material indices of 24..37.
for(let j=0;j<14;j++){
 const m=new Model(),b=[0,0,16,11,0,j<7?1:2,'']
 b.stoop=true
 house(m,b,new T.Group(),()=>0,random(41933*j+83),false)
 const body=pack(m)
 items.push(u32(body.length),body)
}
write(dest+'world.bin',Buffer.concat(slices));write(dest+'index.bin',JSON.stringify(index))
write(dest+'routes.bin',JSON.stringify(schoolStops(centredRoutes(JSON.parse(read(src+'routes.bin'))),region)))
write(dest+'kit.bin',Buffer.concat(items))
await import('./native-houses.mjs')
write('Unity/Assets/Resources/Hadley.bytes',hadley.skyline)
write('Unity/Assets/Resources/JunctionRoof.bytes',junctionRoofBytes())
write('Unity/Assets/Resources/JunctionHomes.bytes',junctionHomeBytes())
write('Unity/Assets/Resources/JunctionWalks.bytes',junctionWalkBytes())
write('Unity/Assets/Resources/WhitneyRoof.bytes',whitneyRoofBytes())
write('Unity/Assets/Resources/Roofscape.bytes',Buffer.concat(silhouettes))
write('Unity/Assets/Resources/RidgeRoof.bytes',ridgeRoofBytes())
write('Unity/Assets/Resources/RidgeLot.bytes',ridgeLotBytes())
write('Unity/Assets/Resources/CivicRoof.bytes',belfry().payload)
const branchRidge=new Model()
buildBranch(branchRidge,true)
const branchData=pack(branchRidge)
write('Unity/Assets/Resources/BranchRoof.bytes',Buffer.concat([u32(1),
 Buffer.from(Float32Array.from([-1319.1,-2320.7]).buffer),
 Buffer.from(Int32Array.from([-10,-17]).buffer),u32(branchData.length),branchData]))
quad.profile(pack,u32)
writeJonesRoof()
// Cherry's nine driveways are drawn in a separate bake. Reserve their actual
// asphalt triangles in the same half-metre field used by roadside grass.
for(const {drive} of loopSites.values())for(const [[x,z],[u,v],[a,b]] of drive.surface.triangles)
  protectWalk([x,0,z,u,0,v,a,0,b],0)
parkProtect(protectWalk)
wildwoodGround(parkingWild,schoolFrame('wild'),stampVerge,outerWild)
westGround(schoolFrame('wild'),stampVerge)
whitneyVerge(stampVerge)
junctionVerge(stampVerge)
saveMargins(streets)
console.log('Yard surfaces',yardSummary,accents)
console.log('Rail corridor',railway.metres,railway.cells,railway.triangles)
console.log({blocks,buildings,halls,eastman,bytes})
