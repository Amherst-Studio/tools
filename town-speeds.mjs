// Public Town of Amherst GIS. Keep geographic facts only, no staff fields.
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
const cache='.cache/town/'
fs.mkdirSync(cache,{recursive:true})
function fetchLayer(file,service,layer,fields){
 const path=cache+file+'.json'
 if(!fs.existsSync(path)){
   const url='https://services.arcgis.com/fvEtUQQPvELjRlqy/arcgis/rest/services/'+service+'/FeatureServer/'+layer+'/query?'
   execFileSync('curl',['-fsSL','--retry','2',url+new URLSearchParams({where:'1=1',outFields:fields,outSR:'4326',f:'geojson'}),'-o',path])
 }
 const json=JSON.parse(fs.readFileSync(path))
 if(!json.features?.length||json.exceededTransferLimit||json.properties?.exceededTransferLimit)throw Error('Incomplete '+service)
 return json.features
}
const project=([x,y])=>[Math.round((x+72.515)*823500)/10,Math.round((42.39-y)*1110900)/10]
const signs=[],zones=[],town=[]
for(const {geometry:g,properties:t} of fetchLayer('features0','SpeedZones',0,'OBJECTID,SIGNTYPE,FACING,Confirmed,Category,SpeedLimit')){
 if(!t.Confirmed||!t.SpeedLimit||t.Category!==4)continue
 for(let f of t.FACING.split(' & ')){
  let a=['North','East','South','West'].indexOf(f)
  if(a<0)throw Error(f)
  signs.push([...project(g.coordinates),a,t.SpeedLimit,t.OBJECTID])
 }
}
for(const {geometry:g,properties:t} of fetchLayer('features1','SpeedZones',1,'OBJECTID,MPH,Name,DIRECTION')){
 for(let path of g.type==='MultiLineString'?g.coordinates:[g.coordinates])zones.push([t.MPH,t.Name||'',path.flatMap(project)])
}
for(const {geometry:g} of fetchLayer('precincts','AmherstVotingPrecincts',1,'OBJECTID')){
 if(g.type!=='Polygon'||g.coordinates.length!==1)throw Error('Review boundary')
 town.push(g.coordinates[0].flatMap(project))
}
console.log(signs.length,'faces on',new Set(signs.map(r=>r[4])).size,'posts,',zones.length,'speed polylines,',town.length,'boundary polygons')
fs.writeFileSync('src/town-speeds.json',JSON.stringify({signs,zones,town}))
