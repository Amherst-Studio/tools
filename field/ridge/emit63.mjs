// Dry geometry emission to stdout only. Packed acceptance happens independently.
import { resolve, dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { existsSync } from 'node:fs'
const load=file=>import(pathToFileURL(resolve(file)))
const {Model}=await load('src/models.js')
const detail={'--garden':'ridgeGarden','--border':'ridgeBorder','--wall':'wall1014'}[process.argv[2]]
if(detail){
  const emit=(await load(process.argv[3]))[detail]
  const m=new Model()
  emit(m)
  for(const values of [m.pos,m.col])process.stdout.write(Buffer.from(Float32Array.from(values).buffer))
}else{
  const {terrainPatch,loopApron}=await load('scripts/hillside.mjs')
  const {home4623,solids4623,lot}=await load(process.argv[2])
  const near=new Model(),far=new Model(),walk=new Model()
  home4623(near,true)
  loopApron(near,{surveyed:true,surface:lot,worldLine:lot.line})
  for(const tri of lot.walk.triangles)terrainPatch(walk,tri,.036,(m,pts)=>{
    for(const [x,y,z] of pts){
      m.pos.push(x,y,z)
      m.col.push(-17,x/3.4,z/3.4)
    }
  })
  const pack=m=>Buffer.concat([m.pos,m.col].map(values=>Buffer.from(Float32Array.from(values).buffer)))
  const module=join(dirname(process.argv[2]),'far.mjs')
  let silhouette
  if(existsSync(module)){
    const {ridgeRoofBytes}=await load(module)
    silhouette=ridgeRoofBytes().subarray(16)
  }else{
    home4623(far,false)
    silhouette=pack(far)
  }
  const meshes=[pack(near),silhouette,pack(walk)]
  process.stdout.write(JSON.stringify({solids:solids4623(),sizes:meshes.map(m=>m.length)})+'\n')
  for(const m of meshes)process.stdout.write(m)
}
