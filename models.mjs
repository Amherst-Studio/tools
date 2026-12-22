// Import only the needed geometry and material groups. No embedded brand
// images, dashboard graphics, or logo textures ship with the car.
import fs from 'node:fs'
import * as T from 'three'
const root='.cache/art/',dest='Unity/Assets/Resources/'
function assembly(name,graph,raw,pick){
 const groups=new Map()
 function accessor(id){
  const a=graph.accessors[id],b=graph.bufferViews[a.bufferView]
  const [type,bytes]=({5121:['UInt8',1],5123:['UInt16LE',2],5125:['UInt32LE',4],5126:['FloatLE',4]})[a.componentType]
  const offset=(a.byteOffset||0)+(b.byteOffset||0),stride=b.byteStride||bytes*({VEC2:2,VEC3:3,VEC4:4,SCALAR:1})[a.type]
  const get=(i,j=0)=>raw['read'+type](offset+i*stride+j*bytes)
  get.count=a.count
  return get
 }
 function traverse(id,parent=new T.Matrix4(),wheel=0){
   const obj=graph.nodes[id]
   if([80,85,90,95].includes(id))wheel=(id-80)/5+1
   const matrix=obj.matrix?new T.Matrix4().fromArray(obj.matrix):new T.Matrix4().compose(new T.Vector3(...(obj.translation??[0,0,0])),new T.Quaternion(...(obj.rotation??[0,0,0,1])),new T.Vector3(...(obj.scale??[1,1,1])))
   matrix.premultiply(parent)
   for(const child of obj.children??[])traverse(child,matrix,wheel)
   if(obj.mesh===undefined||!pick(id,obj))return
   const normal=new T.Matrix3().getNormalMatrix(matrix)
   for(const p of graph.meshes[obj.mesh].primitives){
    const material=p.material??0,code=wheel*100+material
    if(!groups.has(code))groups.set(code,{xyz:[],indices:[]})
    const g=groups.get(code),base=g.xyz.length/8
    const pos=accessor(p.attributes.POSITION),n=accessor(p.attributes.NORMAL),index=accessor(p.indices)
    const tex=p.attributes.TEXCOORD_0===undefined?null:accessor(p.attributes.TEXCOORD_0)
    for(let i=0;i<pos.count;i++){
      const v=new T.Vector3(pos(i),pos(i,1),pos(i,2)).applyMatrix4(matrix)
      const o=new T.Vector3(n(i),n(i,1),n(i,2)).applyMatrix3(normal).normalize()
      g.xyz.push(v.x,v.y,v.z,o.x,o.y,o.z,tex?tex(i):0,tex?1-tex(i,1):0)
    }
    for(let i=0;i<index.count;i+=3){
     const a=index(i)+base,b=index(i+1)+base,c=index(i+2)+base
     g.indices.push(a,matrix.determinant()<0?c:b,matrix.determinant()<0?b:c)
    }
   }
 }
 for(const id of graph.scenes[0].nodes)traverse(id)
 const ints=(...a)=>Buffer.from(new Int32Array(a).buffer)
 const data=[ints(groups.size)]
 for(const [id,g] of groups){
  data.push(ints(id,g.xyz.length/8,g.indices.length),Buffer.from(new Float32Array(g.xyz).buffer),Buffer.from(new Int32Array(g.indices).buffer))
  const bounds=new T.Box3()
  for(let i=0;i<g.xyz.length;i+=8)bounds.expandByPoint(new T.Vector3(...g.xyz.slice(i,i+3)))
  if(id<100||id===118||id===318)console.log(name,id,g.indices.length/3,[...bounds.min,...bounds.max].map(x=>+x.toFixed(2)).join(','))
 }
 fs.writeFileSync(dest+name+'.bytes',Buffer.concat(data))
}
const glb=fs.readFileSync(root+'car.glb'),len=glb.readUInt32LE(12)
const json=JSON.parse(glb.subarray(20,20+len))
assembly('Roadster',json,glb.subarray(28+len),(i,n)=>!(n.name??'').match(/Engine|Emblem|Logo/))
if(process.argv.includes("--car-only"))process.exit(0)
for(const [name,id,out] of [['grass_medium_01',11,'Tuft'],['grass_medium_01',3,'WildGrass'],['shrub_04',0,'Bracken']]){
 assembly(out,JSON.parse(fs.readFileSync(root+name+'.gltf')),fs.readFileSync(root+name+'.bin'),i=>i===id)
 fs.copyFileSync(root+name+'_diff_1k.jpg',dest+out+'.jpg')
}
for(const name of ['worn_asphalt_Diffuse','worn_asphalt_nor_gl','leafy_grass_nor_gl'])fs.copyFileSync(root+name+'.jpg',dest+name+'.jpg')
