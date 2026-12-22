// From the project root with three and Afterhours/tools/meshoptimizer 0.24 installed:
//   node scripts/motor-bake.mjs
//   node scripts/motor-traffic.mjs
//   node scripts/motor-check.mjs .cache/cast-cars/baked
// Both generators stage binary data only. Copy the five validated .bytes files
// into Unity/Assets/Resources/Afterhours/Cars between Unity builds, preserving metadata.
// Afterhours/work/decoder.cjs is Three's libs/draco/gltf/draco_decoder.js.
// Afterhours/work/458.glb is the pinned, unmodified three.js example asset.
// Touring coupe geometry by vicent091036, CC BY 4.0 per three.js media inventory.
// Existing Car Concept CC BY 4.0 by Eric Chadwick / Darmstadt Graphics Group GmbH.
// Full credits, source links and modifications in Unity/Assets/StreamingAssets/CastNotices.txt.
// Adapt donor Draco conversion to separate steering, deduplicate reverse faces, add lamp lenses and bake walking LODs.
import fs from 'node:fs'
import {alignWinding} from './motor-mesh.mjs'
import {Matrix4,Vector3,Quaternion,Matrix3} from 'three'
import {MeshoptSimplifier as mo} from '../Afterhours/tools/node_modules/meshoptimizer/meshopt_simplifier.module.js'
import {createHash} from 'node:crypto'
await mo.ready
import {createRequire} from 'node:module'
const decoder=createRequire(import.meta.url)('../Afterhours/work/decoder.cjs')
const D=await decoder({}),dec=new D.Decoder()
const f=fs.readFileSync('Afterhours/work/458.glb'), end=20+f.readUInt32LE(12),g=JSON.parse(f.subarray(20,end)),bin=f.subarray(end+8)
if(createHash('sha1').update('blob '+f.length+'\0').update(f).digest('hex')!=='435197c5f9b56e08c114505ee019dedbc3d033a3')throw Error('Unexpected source hash')
const parts=new Map()
function traverse(id,base,assembly=0){
 const t=g.nodes[id],mat=base.clone().multiply(new Matrix4().compose(new Vector3(...t.translation),new Quaternion(...t.rotation),new Vector3(...t.scale))),nm=new Matrix3().getNormalMatrix(mat)
 if(t.name.startsWith('wheel_'))assembly=['','wheel_fr','wheel_fl','wheel_rr','wheel_rl'].indexOf(t.name)
 if(t.name.startsWith('steering_')&&t.name!=='steering_column')assembly=5
 if(t.mesh!==undefined) for(const p of g.meshes[t.mesh].primitives){
   const ext=p.extensions.KHR_draco_mesh_compression,b=g.bufferViews[ext.bufferView],data=bin.subarray(b.byteOffset,b.byteOffset+b.byteLength)
   const buf=new D.DecoderBuffer(),mesh=new D.Mesh()
   buf.Init(new Int8Array(data.buffer,data.byteOffset,data.length),data.length)
   if(!dec.DecodeBufferToMesh(buf,mesh).ok())throw Error(t.name)
   function attr(name){
     const a=new D.DracoFloat32Array()
     if(!dec.GetAttributeFloatForAllPoints(mesh,dec.GetAttributeByUniqueId(mesh,ext.attributes[name]),a)) throw Error(name)
     const r=Float32Array.from({length:a.size()},(_,i)=>a.GetValue(i));D.destroy(a);return r
   }
   let key=p.material
   if(t.name.startsWith('rim_'))key=17
   if(t.name==='brake')key=18
   if(t.name==='grills')key=19
   if(t.name==='nuts')key=10
   if(t.name==='brakes'||t.name==='lights_red')key=20
   const k=assembly*100+key
   if(!parts.has(k))parts.set(k,[[],[]])
   const [v,i]=parts.get(k),offset=v.length/8
   let pos=attr('POSITION'),norm=attr('NORMAL'),uv=attr('TEXCOORD_0')
   for(let j=0;j<mesh.num_points();j++){
      const a=new Vector3().fromArray(pos,3*j).applyMatrix4(mat),n=new Vector3().fromArray(norm,3*j).applyNormalMatrix(nm)
      a.z=.17-a.z
      v.push(a.x,a.y,a.z,n.x,n.y,-n.z,uv[j*2],1-uv[j*2+1])
   }
   const idx=new D.DracoInt32Array()
   for(let j=0;j<mesh.num_faces();j++){
     dec.GetFaceFromMesh(mesh,j,idx);i.push(offset+idx.GetValue(0),offset+idx.GetValue(2),offset+idx.GetValue(1))
   }
   D.destroy(idx);D.destroy(buf);D.destroy(mesh)
 }
 for(const q of t.children||[])traverse(q,mat,assembly)
}
traverse(0,new Matrix4());D.destroy(dec)
const root='Unity/Assets/Resources/', out=(process.env.MOTOR_OUTPUT||'.cache/cast-cars/baked')+'/'
fs.mkdirSync(out,{recursive:true})
const u=x=>Buffer.from(new Uint32Array(x).buffer)
function save(name,meshes){
 const buffers=[u([meshes.size])]; let count=0
 for(const [id,[v,i]] of meshes){
   if(!v.every(Number.isFinite)||!i.length||!i.every(a=>a>=0&&a<v.length/8)||i.length%3)throw Error('invalid mesh '+id)
   buffers.push(u([id,v.length/8,i.length]),Buffer.from(new Float32Array(v).buffer),u(i));count+=i.length/3
 }
 console.log(name,meshes.size,'parts',count,'triangles')
 fs.writeFileSync(out+name+'.bytes',Buffer.concat(buffers))
}
// Chamfered lamp bezels, diffusers and license plate recess, tied to the car's rear contour.
function bezel(key,x,y,z,w,h,depth,bevel){
 if(!parts.has(key))parts.set(key,[[],[]])
 const [v,i]=parts.get(key),n=v.length/8
 const corners=[[-1,-1],[-1,1],[1,1],[1,-1]]
 for(let ring=0;ring<2;ring++)for(let j=0;j<4;j++){
   const [a,b]=corners[j],r=ring?bevel:0,px=x+a*(w*.5-r),py=y+b*(h*.5-r)
   v.push(px,py,z+(ring?0:depth)+.155*(py-y),a*.23,b*.23+.15,-.937,(a+1)*.5,(b+1)*.5)
   const s=n+j,t=n+(j+1)%4
   if(ring)i.push(s,t,t+4,s,t+4,s+4)
 }
 i.push(n+4,n+5,n+6,n+4,n+6,n+7)
}
bezel(13,0,.565,-2.096,.372,.127,.072,.005)
for(const s of [-1,1]){
 bezel(12,.325*s,.559,-2.075,.124,.044,.065,.006)
 bezel(21,.325*s,.559,-2.079,.105,.032,.007,.004)
}
// The exporter emitted most faces twice with opposite winding. Keep original normals
// and UV seam splits for the hero. Use the outward pane for single-sided AutoGlass.
function faceFilter(v,i,grid,hero){
 const n=v.length/8, ids=new Uint32Array(n),points=new Map()
 for(let j=0;j<n;j++){
   let p=j*8,k=Math.round(v[p]/grid)+','+Math.round(v[p+1]/grid)+','+Math.round(v[p+2]/grid)
   if(!points.has(k))points.set(k,j)
   ids[j]=points.get(k)
 }
 const lookup=new Map(),ix=[]
 for(let j=0;j<i.length;j+=3){
   let a=i[j],b=i[j+1],c=i[j+2],s=ids[a],t=ids[b],q=ids[c]
   if(s===t||t===q||s===q) continue
   const key=[s,t,q].sort((a,b)=>a-b).join()
   if(lookup.has(key)){
      const k=lookup.get(key),p=a*8
      if(hero&&v[p]*v[p+3]+(v[p+1]-.585)*v[p+4]+(v[p+2]-.14)*v[p+5]>0){ix[k]=a;ix[k+1]=b;ix[k+2]=c}
      continue
   }
   lookup.set(key,ix.length)
   if(hero)ix.push(a,b,c);else ix.push(s,t,q)
 }
 return new Uint32Array(ix)
}
function compact(v,i){
 const [ids,len]=mo.compactMesh(i),res=new Float32Array(len*8)
 for(let j=0;j<ids.length;j++)if(ids[j]<len)res.set(v.subarray(j*8,j*8+8),ids[j]*8)
 return [res,i]
}
// Omit badge geometry and the manufacturer's inscriptions by component
// bounds. The original data bakes those as untextured metal, including the
// shield backing plate. Keep lights, exhausts, mirrors and dashboard dials.
const omit=(id,x,y,z)=>{
 if(id===13)return Math.abs(x)>.88&&y>.34&&y<.40&&z<-.64&&z>-.84
 if(id===16)return z>.92
 if(id!==10)return false
 return z>2.10 ||
     (Math.abs(x)<.16&&y>.74&&z<-1.62) ||
     (Math.abs(x)>.88&&y<.41&&z<-.63&&z>-.88) ||
     (Math.abs(x)>.86&&y>.68&&y<.80&&z>.90&&z<1.04) ||
     (x>.43&&x<.54&&y>.78&&y<.81&&z>.745&&z<.780)
}
for(const key of [10,16,13]){
 const [body,panels]=parts.get(14),panelMap=new Map()
 const [v,ix]=parts.get(key),kept=[]
 for(let j=0;j<ix.length;j+=3){
   const hide=[ix[j],ix[j+1],ix[j+2]].map(k=>omit(key,v[k*8],v[k*8+1],v[k*8+2]))
   if(hide.some(Boolean)&&!hide.every(Boolean))throw Error('partial badge removal')
   if(!hide[0])kept.push(ix[j],ix[j+1],ix[j+2])
   else if((key===16||key===10)&&v[8*ix[j]+2]>.90&&v[8*ix[j]+1]>.54){
     // The original hood and fenders have recessed mounts. Cap them with
     // uninterrupted enamel and normals following the surrounding bodywork.
     for(let k=0;k<3;k++){
       const point=ix[j+k],base=point*8
       if(!panelMap.has(point)){
         panelMap.set(point,body.length/8)
         const [x,y,z]=v.slice(base,base+3)
         const normal=z>2?new Vector3(0,.89,.455):new Vector3(Math.sign(x),.67+3*(y-.73),.13)
         normal.normalize()
         body.push(x,y,z,normal.x,normal.y,normal.z,v[base+6],v[base+7])
       }
       panels.push(panelMap.get(point))
     }
   }
 }
 parts.set(key,[v,kept])
}
// Re-upholster the dashboard separately from seat leather, using the
// disconnected components in material 6. Split only on existing seams.
{
 const [v,ix]=parts.get(6),dash=[],seat=[],door=[]
 const panel=k=>{
   const x=Math.abs(v[8*k]),y=v[8*k+1],z=v[8*k+2]
   if(y>.49&&z>.687&&x<.77)return 22
   if(x>.635)return 23
   return 6
 }
 const uses=new Map()
 for(let j=0;j<ix.length;j+=3){
   const a=ix[j],b=ix[j+1],c=ix[j+2]
   for(const [s,t] of [[a,b],[b,c],[c,a]]){
     if(!uses.has(s))uses.set(s,[])
     uses.get(s).push(t)
   }
 }
 const ids=new Map()
 for(const k of uses.keys()){
   if(ids.has(k))continue
   const todo=[k],group=[]
   while(todo.length){
     const q=todo.pop()
     if(ids.has(q))continue
     ids.set(q,-1);group.push(q)
     for(const o of uses.get(q))if(!ids.has(o))todo.push(o)
   }
   const finish=group.every(q=>panel(q)===22)?22:group.every(q=>Math.abs(v[8*q])>.635)?23:6
   for(const q of group)ids.set(q,finish)
 }
 for(let j=0;j<ix.length;j+=3){
   const finish=ids.get(ix[j])
   ;(finish===22?dash:finish===23?door:seat).push(ix[j],ix[j+1],ix[j+2])
 }
 if(!dash.length||!door.length||!seat.length)throw Error('upholstery grouping failed')
 parts.set(6,[v,seat]);parts.set(22,[v,dash]);parts.set(23,[v,door])
}
const coupe=new Map()
for(const [id,[v,i]] of parts){
 const f32=new Float32Array(v)
 coupe.set(id,compact(f32,faceFilter(v,i,.000001,true)))
}
alignWinding(...coupe.get(14))
save('Coupe',coupe)
const road=fs.readFileSync(root+'Roadster.bytes')
let p=4
const gt=new Map(), trim=new Map()
for(let k=0;k<road.readUInt32LE(0);k++){
 const id=road.readUInt32LE(p),n=road.readUInt32LE(p+4),len=road.readUInt32LE(p+8)
 const v=new Float32Array(road.buffer,road.byteOffset+p+12,n*8),i=new Uint32Array(road.buffer,road.byteOffset+p+12+n*32,len)
 p+=12+n*32+len*4
 if(id===3||id===6){
   const rim=[],shell=[]
   const isRim=k=>Math.abs(v[k*8])<.178&&v[k*8+2]>.85&&v[k*8+2]<1.006&&v[k*8+1]>.499&&v[k*8+1]<.805
   for(let j=0;j<i.length;j+=3){
      const a=isRim(i[j])
      if(a!==isRim(i[j+1])||a!==isRim(i[j+2]))throw Error('steering cut crosses a triangle')
      ;(a?rim:shell).push(i[j],i[j+1],i[j+2])
   }
   if(rim.length/3!==(id===3?672:864))throw Error('unexpected steering mesh')
   trim.set(id,compact(v,Uint32Array.from(shell)))
   trim.set(id+500,compact(v,Uint32Array.from(rim)))
 }
 const a=Math.floor(id/100)
 // Undo the source front axle's 30-degree presentation pose, just as Roadster.Wheels does.
 if(a===1||a===2){
   for(let j=0;j<v.length;j+=8)for(let h of [0,3]){
     const ox=h?0:a===1?.975:-.975,oz=h?0:1.4857
     const x=v[j+h]-ox,z=v[j+h+2]-oz
     v[j+h]=ox+x*.866025404+z*.5;v[j+h+2]=oz+z*.866025404-x*.5
   }
 }
 gt.set(id,[v,i])
}
// Each weld can join a smooth exterior to an oppositely oriented interior
// vertex. Restore a unique normal on each side of a crease. Without this the
// interpolated length can cross zero and produce unstable specular flashes.
function restoreCorners(v,i){
 const out=Array.from(v),splits=new Map(),indices=i.slice()
 for(let j=0;j<i.length;j+=3){
   const a=i[j]*8,b=i[j+1]*8,c=i[j+2]*8
   const ab=new Vector3(v[b]-v[a],v[b+1]-v[a+1],v[b+2]-v[a+2])
   const ac=new Vector3(v[c]-v[a],v[c+1]-v[a+1],v[c+2]-v[a+2])
   const face=ab.cross(ac).normalize()
   if(face.lengthSq()<.9)continue
   for(let k=0;k<3;k++){
     const id=i[j+k],p=id*8
     const n=new Vector3(v[p+3],v[p+4],v[p+5]).normalize()
     const dot=n.dot(face)
     if(dot>.82)continue
     if(!splits.has(id))splits.set(id,[])
     const reuse=splits.get(id).find(t=>t.normal.dot(face)>.88)
     if(reuse){indices[j+k]=reuse.target;continue}
     if(dot<0)n.negate()
     if(Math.abs(dot)<=.82)n.lerp(face,.85).normalize()
     const target=indices[j+k]=out.length/8
     splits.get(id).push({normal:n,target})
     out.push(v[p],v[p+1],v[p+2],n.x,n.y,n.z,v[p+6],v[p+7])
   }
 }
 return compact(new Float32Array(out),indices)
}
function parked(src,classic){
 const result=new Map()
 for(const [id,[v,ix]] of src){
   const key=id%100, important=(classic?[1,11,13,14]:[4,5,9,14,20,21]).includes(key)
   let i=faceFilter(v,ix,important?.009:.022,false)
   if(i.length>84) i=mo.simplify(i,v,8,Math.min(i.length,3*Math.max(24,Math.floor(ix.length*(important?.044:.017)))),.019,['Prune'])[0]
   if(!i.length)continue
   let [verts,ind]=compact(v,i)
   if(key!==(classic?1:9))alignWinding(verts,ind)
   if(!classic)[verts,ind]=restoreCorners(verts,ind)
   if(!result.has(key))result.set(key,[[],[]])
   const [out,indices]=result.get(key),offset=out.length/8
   for(let x of verts)out.push(x)
   for(let x of ind)indices.push(x+offset)
 }
 return result
}
save('Parked',parked(coupe,false))
save('ParkedGT',parked(gt,true))

save('GTTrim',trim)
