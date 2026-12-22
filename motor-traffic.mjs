// Licensed CC BY 4.0 designs from vinish.dev. Credits in Unity/Assets/StreamingAssets/CastNotices.txt.
// Rebuild from project root with node scripts/motor-traffic.mjs. Keep live assets
// untouched until native packaging is idle and output passes the binary checks.
import fs from 'node:fs'
import {alignWinding} from './motor-mesh.mjs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {Matrix4,Quaternion,Vector3} from 'three'
import {MeshoptSimplifier as mo} from '../Afterhours/tools/node_modules/meshoptimizer/meshopt_simplifier.module.js'
await mo.ready
const source='.cache/cast-cars/'
fs.mkdirSync(source,{recursive:true})
const vehicles=[
 ['executive-sedan','ebee0b15f33ea53442b8f0b803cceacba636f935bdc89b78220f4d18671b408c',.943,1],
 ['electric-fastback','d7dae8863d0b6fc4fd42a6201b19f86cb67f3e3497fbe385d602396941939929',.934,1],
 ['hot-hatchback','fab901c9018e8c95d7157cb88427a458e865028d5547f00065310147cc5366ab',.895,1],
 ['boxy-off-roader','e05c64f1b8f131c1a1d88d55c506afc008bbd5378a8523123dc006c5812aba7e',.966,1],
 ['grand-tourer','7998bce260ca45c5f0a5a9eea5ceb06c76c0f61399e1e2394c4dcaca0383c9c4',.949,1.026],
 ['luxury-suv','40990c9f7c06e5407d8f52186ec2a393322e339acfaf88cd8a50e382daa5f8b8',.982,1]
]
// Swatches defined by scripts/coachwork.mjs and shared with StreetFleet.
// Keep the same 12 paint choices and lamp states without per-car materials.
const slot={
 'Gap':1,'Arch':2,'Under':21,'Seal':1,'Plastic':2,'Piano':11,'Wiper':1,'Handle_Cup':11,
 'Glass':20,'Glass_Dark':20,'Frit':1,'Chrome':3,'Satin':4,'Alu':4,'Steel':4,'Bolt':4,'Cast':10,
 'Exhaust':4,'Chassis':6,'Spring':10,'Damper':10,'Pad':10,'Caliper_Grey':10,'Caliper_Black':11,'Caliper_Red':13,
 'Dark':5,'Lens':22,'Lens_Red':23,'Lens_Smoke':23,'Lens_Dim':23,'Lamp_Black':5,'Lamp_Chrome':3,
 'Lamp_Wall':11,'Lamp_RedDark':12,'Lamp_Red':13,'LED_Red':23,'LED':22,'Lamp_Amber':14,'Projector':22,
 'Reflector':13,'Grille_Frame':11,'Mesh_Square':21,'Mesh_Hex':21,'Mesh_Chrome':21,
 'Mirror':20,'Mirror_Case':2,'Plate':1,'Plate_Back':1,'Trim':6,'Skin':6,'Carpet':2,
 'Headliner':7,'Headliner_Dark':2,'Seat':7,'Seat_Cloth':6,'Seat_Cream':19,'Seat_Insert':7,'Seat_Tan':18,
 'Seat_Insert_Tan':18,'Seat_Insert_Cream':19,'Wood':18,'Screens':20,'Screen_Edge':11,
 'Speaker':6,'Belt':2,'Belt_Red':13,'Pedal':21,'Alloy':9,'Alloy_Dark':10,'Alloy_Black':11,'Alloy_Gun':10,
 'Cap':9,'Disc':10,'Disc_Hat':4,'Tyre':8,'Tread_Car':8,'Tread_Sport':8,'Sidewall':8,
 'Tyre_Block':8,'Tread_AT':8,'Rubber':8,'Carbon':11
}
function load([name,hash,w,scale]){
 const file=source+name+'.glb'
 if(!fs.existsSync(file))execFileSync('curl',['-fsSL','--retry','2','--max-time','60','https://models.vinish.dev/realistic-cars/'+name+'.glb','-o',file])
 const b=fs.readFileSync(file)
 assert.equal(createHash('sha256').update(b).digest('hex'),hash)
 const end=20+b.readUInt32LE(12),g=JSON.parse(b.subarray(20,end)),start=end+8
 assert.match(g.asset.copyright,/vinish.dev .+CC BY 4.0/)
 function attribute(id){
   const a=g.accessors[id],view=g.bufferViews[a.bufferView],off=start+(view.byteOffset||0)+(a.byteOffset||0)
   const stride=view.byteStride||(a.componentType===5123?2:a.type==='VEC3'?12:4)
   return {count:a.count,point:i=>new Vector3(b.readFloatLE(off+i*stride),b.readFloatLE(off+i*stride+4),b.readFloatLE(off+i*stride+8)),
     index:i=>a.componentType===5123?b.readUInt16LE(off+i*stride):b.readUInt32LE(off+i*stride)}
 }
 const front=g.nodes.find(n=>n.name==='Wheel_FL'),back=g.nodes.find(n=>n.name==='Wheel_RL')
 const wheel=g.meshes[front.mesh],radius=front.translation[1]
 const wheelWidth=Math.max(...wheel.primitives.map(p=>g.accessors[p.attributes.POSITION].max[0]))
 const wheelX=Math.min(1,.133/(wheelWidth*scale))
 const groups=[]
 let minZ=99,maxZ=-99
 for(const node of g.nodes){
   // Fleet instances the same rim at each axle and mirrors it on the left.
   const rolling=node.name.startsWith('Wheel_')
   if(rolling&&node!==front)continue
   const mat=new Matrix4()
   if(!rolling)mat.compose(new Vector3(...(node.translation||[0,0,0])),new Quaternion(...(node.rotation||[0,0,0,1])),new Vector3(1,1,1))
   for(const p of g.meshes[node.mesh].primitives){
     const label=g.materials[p.material].name,glass=label==='Glass'||label==='Glass_Dark'
     let material=label.startsWith('Paint_')?0:slot[label]
     if(name==='boxy-off-roader'&&label==='Paint_White')material=19
     assert(Number.isInteger(material),label)
     const pos=attribute(p.attributes.POSITION),norm=attribute(p.attributes.NORMAL),ind=attribute(p.indices)
     const v=new Float32Array(pos.count*8),ii=[]
     for(let j=0;j<pos.count;j++){
       const q=pos.point(j).applyMatrix4(mat),n=norm.point(j).transformDirection(mat)
       // Source model follows glTF's +X left. Mirror the body for left-hand
       // driving in Unity, leaving the positive-x rolling assembly on the right.
       if(rolling){q.x*=wheelX;n.x/=wheelX;n.normalize()}else{q.x*=-1;n.x*=-1;minZ=Math.min(minZ,q.z);maxZ=Math.max(maxZ,q.z)}
       if(n.length()<.1)n.set(0,1,0)
       const shade=glass?Math.max(0,Math.min(1,(q.y-1)*1.45)):0
       v.set([q.x*scale,q.y*scale,q.z*scale,n.x,n.y,n.z,material,shade],j*8)
     }
     for(let j=0;j<ind.count;j+=3){
       const a=ind.index(j),c=ind.index(j+1),d=ind.index(j+2)
       // This trim omits roof cargo and carriers for clearance in the original truck slot.
       if(name==='boxy-off-roader'&&label!=='Paint_White'&&Math.max(v[8*a+1],v[8*c+1],v[8*d+1])>1.933)continue
       if(rolling)ii.push(a,c,d);else ii.push(a,d,c)
     }
     if(ii.length)groups.push({part:rolling?2:glass?1:0,label,v,i:Uint32Array.from(ii),node:node.name})
   }
 }
 const center=(minZ+maxZ)/2
 for(const g of groups)if(g.part!==2)for(let i=2;i<g.v.length;i+=8)g.v[i]-=center*scale
 const spec=[w,(maxZ-minZ)*.5*scale,radius*scale,(front.translation[0]+back.translation[0])*.5*scale,
    (center-front.translation[2])*scale,(center-back.translation[2])*scale]
 return {groups,spec}
}
function weld(v,src,size){
 const map=new Map(),indices=new Uint32Array(v.length/8)
 for(let j=0;j<v.length;j+=8){
   const k=Math.round(v[j]/size)+','+Math.round(v[j+1]/size)+','+Math.round(v[j+2]/size)
   if(!map.has(k))map.set(k,j/8)
   indices[j/8]=map.get(k)
 }
 const result=[],seen=new Set()
 for(let j=0;j<src.length;j+=3){
   let a=indices[src[j]],b=indices[src[j+1]],c=indices[src[j+2]]
   if(a===b||a===c||b===c)continue
   const k=[a,b,c].sort((a,b)=>a-b).join()
   if(seen.has(k))continue
   seen.add(k);result.push(a,b,c)
 }
 return new Uint32Array(result)
}
function reduce({part,label,node,i,v},lod){
 const pane=part===1,tire=part===2
 if(tire&&/^(Tyre|Tread)/.test(label))return
 if(/^(Spring|Damper|Pad|Bolt|Chassis|Cast|Pedal|Belt|Speaker|Disc|Disc_Hat|Tread_Car|Tread_Sport|Sidewall|Tyre_Block|Seat_Insert_Tan|Seat_Insert_Cream|Seat_Insert|Seat_Cloth)$/.test(label))return
 if(lod>0&&/^(Dark|Caliper|Seat_Insert|Screen|Wiper|Handle_Cup|Disc|LED|Projector|Lamp_Black|Frit|Cap|Exhaust|Wood)/.test(label))return
 if(lod===2&&(/^(Alloy_Dark|Seat|Skin|Speaker|Trim|Headliner|Belt|Carpet|Exhaust|Disc|Steel|Frit|Carbon|Wiper|Gap|Seal|Mesh_Chrome|Mirror|Lamp_Wall|Piano|Tyre_Block)/.test(label)||node==='Steering_Wheel'))return
 if(lod===0&&/^(Belt|Rubber|Headliner|Steel|Screens|Screen_Edge)$/.test(label))return
 const body=label.startsWith('Paint_'),important=/^(Lens|Plate|Tyre|Glass)/.test(label)
 let ratio=(pane?[.60,.30,.074]:tire?[.128,.054,.014]:body?[.275,.14,.042]:important?[.48,.22,.085]:[.114,.044,.017])[lod]
 const target=Math.min(i.length,3*Math.max(important?8:4,Math.floor(i.length/3*ratio)))
 let ids=i.slice()
 if(target<i.length){
   const error=tire?[.014,.038,.067][lod]:[.009,.018,.042][lod]
   if(body&&lod<2){
     // Paint shares boundaries with glass, arch liners and door creases. Preserve
     // the source normals and prohibit positional welding across those seams.
     const normals=new Float32Array(3*v.length/8)
     for(let j=0;j<v.length/8;j++)normals.set(v.subarray(j*8+3,j*8+6),j*3)
     ids=mo.simplifyWithAttributes(ids,v,8,normals,3,[.06,.06,.06],null,target,.04,['Prune'])[0]
   }else ids=mo.simplify(ids,v,8,target,error,['Prune'])[0]
   if((!body||lod===2)&&ids.length>target*1.28){
     for(let grid of [.00012,.0035,.008,.016,.032,.06,.09]){
       const scale=tire?.85:1
       if(grid>[.032,.06,.091][lod])break
       const pre=weld(v,i,grid*scale)
       if(pre.length<=target*.86)break
       const alt=mo.simplify(pre,v,8,Math.min(target,pre.length),error*1.5,['Prune'])[0]
       if(alt.length&&alt.length<ids.length)ids=alt
       if(ids.length<target*1.2)break
     }
   }
 }
 if(!ids.length)return
 const [remap,n]=mo.compactMesh(ids),data=new Float32Array(n*8)
 for(let j=0;j<remap.length;j++)if(remap[j]<n)data.set(v.subarray(j*8,j*8+8),remap[j]*8)
 return body&&lod<2?protectPaint(data,ids):[data,ids]
}
// Material palettes have no image UV channel. Keep the mounting geometry, add
// thin raised vanity lettering and model the chrome grille as open slats.
const glyph={
 A:'010101111101101',C:'111100100100111',D:'110101101101110',E:'111100110100111',
 F:'111100110100100',G:'111100101101111',H:'101101111101101',I:'111010010010111',
 L:'100100100100111',M:'101111111101101',N:'101111111111101',P:'110101110100100',
 R:'110101110101101',S:'111100111001111',U:'101101101101111',V:'101101101101010',Y:'101101010010010'
}
const vanity=['VALLEY','CAMPUS','PUFFER','HADLEY','SPRING','CHERRY']
function highlights(vs,ix,groups,name,lod){
 function quad(a,b,c,d,normal,swatch){
   const n=vs.length/8
   for(const p of [a,b,c,d])vs.push(p.x,p.y,p.z,normal.x,normal.y,normal.z,swatch,0)
   ix.push(n,n+1,n+2,n,n+2,n+3)
 }
 const text=vanity[vehicles.findIndex(([id])=>id===name)]
 const plate=groups.find(g=>g.label==='Plate')
 assert(plate&&plate.v.length===64)
 for(const p of [0,32]){
   const v=plate.v
   const tl=new Vector3().fromArray(v,p),bl=new Vector3().fromArray(v,p+8),br=new Vector3().fromArray(v,p+16)
   const normal=new Vector3().fromArray(v,p+3).normalize()
   const center=tl.clone().lerp(br,.5)
   const right=br.clone().sub(bl).normalize(),up=tl.clone().sub(bl).normalize()
   function rect(x,y,w,h,d,key){
     const at=(u,t)=>center.clone().addScaledVector(right,x+u*w*.5).addScaledVector(up,y+t*h*.5).addScaledVector(normal,d)
     quad(at(-1,-1),at(1,-1),at(1,1),at(-1,1),normal,key)
   }
   rect(0,0,.328,.137,.009,1)
   rect(0,0,.317,.128,.011,16)
   if(lod!==0)continue
   rect(0,.048,.19,.008,.013,20)
   rect(0,-.05,.22,.005,.013,17)
   for(let g=0;g<6;g++){
     const shape=glyph[text[g]]
     for(let row=0;row<5;row++)for(let col=0;col<3;){
       if(shape[row*3+col]==='0'){col++;continue}
       let end=col+1
       while(end<3&&shape[row*3+end]==='1')end++
       rect((g-2.5)*.046+((col+end-1)*.5-1)*.011,(2-row)*.014,(end-col)*.011,.014,.013,17)
       col=end
     }
   }
 }
 const grille=groups.find(g=>g.label==='Mesh_Chrome')
 if(!grille||lod!==0)return
 const {v,i}=grille
 // Sample each slat on the source grille instead of assuming a flat front.
 function surface(x,y){
   for(let j=0;j<i.length;j+=3){
     const a=i[j]*8,b=i[j+1]*8,c=i[j+2]*8
     const u=v[b]-v[a],t=v[b+1]-v[a+1],r=v[c]-v[a],s=v[c+1]-v[a+1],det=u*s-t*r
     if(Math.abs(det)<1e-10)continue
     const A=((x-v[a])*s-(y-v[a+1])*r)/det,B=((y-v[a+1])*u-(x-v[a])*t)/det
     if(A>=0&&B>=0&&A+B<=1)return new Vector3(x,y,v[a+2]*(1-A-B)+v[b+2]*A+v[c+2]*B+.005)
   }
 }
 const up=new Vector3(0,.0023,0),normal=new Vector3(0,0,1)
 const height=name==='grand-tourer'?.47:.72
 for(let row=-4;row<=4;row++){
   let prev=null
   for(let k=-11;k<=11;k++){
     const point=surface(k*.044,height+row*.03)
     if(point&&prev)quad(prev.clone().sub(up),point.clone().sub(up),point.clone().add(up),prev.clone().add(up),normal,4)
     prev=point
   }
 }
}
// Keep the authored smooth normal on regular panels. A reduced triangle at a
// crease can reuse an incompatible corner normal belonging to another panel.
// Split only those corners and blend the bad normals toward the correct face.
function protectPaint(data,ids){
 const v=Array.from(data)
 alignWinding(v,ids)
 for(let j=0;j<ids.length;j+=3){
   const a=ids[j]*8,b=ids[j+1]*8,c=ids[j+2]*8
   const f=new Vector3(v[b]-v[a],v[b+1]-v[a+1],v[b+2]-v[a+2]).cross(
     new Vector3(v[c]-v[a],v[c+1]-v[a+1],v[c+2]-v[a+2])).normalize()
   if(f.lengthSq()<.95)continue
   for(let q=0;q<3;q++){
     const p=ids[j+q]*8,n=new Vector3().fromArray(v,p+3)
     if(n.dot(f)>.82)continue
     n.lerp(f,.88).normalize()
     ids[j+q]=v.length/8
     v.push(v[p],v[p+1],v[p+2],n.x,n.y,n.z,v[p+6],v[p+7])
   }
 }
 return [Float32Array.from(v),ids]
}

function pack(groups,part,lod,r,name){
 const vs=[],ix=[]
 for(const group of groups){
   if(group.part!==part)continue
   const result=reduce(group,lod)
   if(!result)continue
   const [v,i]=result,offset=vs.length/8
   for(let value of v)vs.push(value)
   for(let value of i)ix.push(offset+value)
   if(process.env.MOTOR_TRACE)console.log(lod,part,group.label,i.length/3)
 }
 if(part===0)highlights(vs,ix,groups,name,lod)
 if(part===2){
   // Rebuild the tire from the authored section. Decimating the tread itself
   // would shrink the contact patch and make the car bounce when its LOD changes.
   const tire=groups.find(g=>g.label==='Tyre'&&g.part===2)
   let w=0,inner=Infinity
   for(let i=0;i<tire.v.length;i+=8){
     w=Math.max(w,Math.abs(tire.v[i]))
     inner=Math.min(inner,Math.hypot(tire.v[i+1],tire.v[i+2]))
   }
   const count=[44,24,16][lod]
   const profile=[[-.87,inner,-1,0],[-1,r*.9,-.98,.2],[-.9,r*.976,-.65,.76],[-.68,r,-.05,1],
       [.68,r,.05,1],[.9,r*.976,.65,.76],[1,r*.9,.98,.2],[.87,inner,1,0]]
   const start=vs.length/8
   for(let [x,rad,n,up] of (lod===2?profile.filter((_,i)=>![2,5].includes(i)):profile)){
     for(let i=0;i<count;i++){
       const a=i*2*Math.PI/count,y=Math.cos(a),z=Math.sin(a),mag=Math.hypot(n,up)
       const k=vs.length/8,t=k+(i===count-1?1-count:1)
       vs.push(x*w,rad*y,rad*z,n/mag,up*y/mag,up*z/mag,8,0)
       if(k>=start+count)ix.push(k-count,t-count,t,k-count,t,k)
     }
   }
   // One smooth rotor behind the artist's rim instead of its perforated disc.
   const rim=vs.length/8
   vs.push(.022,0,0,1,0,0,10,0)
   for(let i=0;i<count;i++){
     const a=i*2*Math.PI/count
     vs.push(.022,inner*.91*Math.cos(a),inner*.91*Math.sin(a),1,0,0,10,0)
     ix.push(rim,rim+1+i,rim+1+(i+1)%count)
   }
 }
 if(part!==1)alignWinding(vs,ix)
 assert(vs.length/8<=65535&&ix.length<=500000&&ix.length>0)
 return [Buffer.concat([Buffer.from(Uint32Array.of(vs.length/8,ix.length).buffer),Buffer.from(Float32Array.from(vs).buffer),Buffer.from(Uint16Array.from(ix).buffer)]),ix.length/3]
}
const existing=fs.readFileSync('Unity/Assets/Resources/LocalFleet.bytes')
assert.equal(existing.readUInt32LE(4),24);assert.equal(existing.readUInt32LE(8),12)
const binary=[existing.subarray(0,12+6*24+3*12)]
for(const model of vehicles){
 const {groups,spec}=load(model),bands=[]
 binary.push(Buffer.from(Float32Array.from(spec).buffer))
 for(let level=0;level<3;level++){
   let total=0,stats=[]
   for(let p=0;p<3;p++){
     const [mesh,t]=pack(groups,p,level,spec[2],model[0])
     binary.push(mesh);stats.push(t);total+=p===2?4*t:t
   }
   bands.push(total+' ('+stats.join(',')+')')
 }
 console.log(model[0],bands.join(' / '))
}
const data=Buffer.concat(binary)
console.log('Bytes',data.length)
const out=process.env.MOTOR_OUTPUT||'.cache/cast-cars/baked'
fs.mkdirSync(out,{recursive:true})
fs.writeFileSync(out+'/Traffic.bytes',data)
