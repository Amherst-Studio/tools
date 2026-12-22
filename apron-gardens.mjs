// Reuse the street fleet and three timber-post variants. Bake a per-lot
// mowing pattern and the soft shadow along actual fallback wall positions.
// No image samples or identifying data are stored in the game.
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import {deflateRawSync,inflateSync} from 'node:zlib'
import {Model} from '../src/models.js'
import {height} from './graded-height.mjs'
import {ruralBox} from './postbox.mjs'
import spots from '../src/apron-sites.json' with {type:'json'}
import {clamp,random} from '../src/geo.js'
import assert from 'node:assert/strict'
const root='Unity/Assets/StreamingAssets/Amherst/'
const index=JSON.parse(read(root+'index.bin')),world=read(root+'world.bin')
const tiles=new Map(),lots=new Map(),items=new Map()
const apron=read(root+'aprons.bin')
for(let k=4;k<apron.length;){
  const i=apron.readInt16LE(k),j=apron.readInt16LE(k+2)
  tiles.set(i+','+j,[]);k+=8+apron.readInt32LE(k+4)
}
const parts=[Buffer.from('GDN1')]
for(let [tint,wood]of [['#273238','#82735e'],['#843e38','#a28872'],['#c1baa7','#696157']]){
   const m=new Model();ruralBox(m,0,0,0,tint,wood)
   const y=height(0,0)
   for(let i=1;i<m.pos.length;i+=3)m.pos[i]-=y
   const a=Buffer.from(Float32Array.from([...m.pos,...m.col]).buffer),head=Buffer.alloc(4)
   head.writeUInt32LE(a.length);parts.push(head,a)
}
function insert(m,key,obj){
 if(!m.has(key))m.set(key,[])
 m.get(key).push(obj)
}
function tile(i,j){
 const key=i+','+j
 if(!index[key])return null
 if(tiles.has(key)&&tiles.get(key).meta)return tiles.get(key)
 const [pos,len]=index[key],buf=inflateSync(world.subarray(pos,pos+len))
 const k=4+buf.readUInt32LE()
 const result={meta:JSON.parse(buf.subarray(4,k))[0],ground:buf.subarray(k,k+288*288*4)}
 if(tiles.has(key))tiles.set(key,result)
 return result
}
const roster=[]
for(const [kind,x,z,yaw,fid,idx]of spots){
 const c=Math.cos(yaw),s=Math.sin(yaw),i=Math.floor(x/144),j=Math.floor(z/144)
 const pos=(u,v)=>[x+c*u-s*v,z+s*u+c*v]
 const key=[i,j].join()
 if(!tiles.has(key))continue
 const {ground}=tile(i,j)
 const k=4*(Math.floor((x-i*144)*2)+288*Math.floor((z-j*144)*2))
 if(ground[k+2]>112||ground[k+1]<101)continue
 if(kind>=44){
   const center=height(x,z)
   const slope=(height(...pos(0,2))-height(...pos(0,-2)))*.25
   const bank=(height(...pos(1,0))-height(...pos(-1,0)))*.5
   const rough=[-1,1].some(u=>[-2,2].some(v=>Math.abs(height(...pos(u,v))-(center+slope*v+bank*u))>.092))
   if(rough||Math.abs(bank)>.095||Math.abs(slope)>.148)continue
 }
 insert(items,key,[kind,x,z,yaw]);roster.push([kind,x,z,yaw,fid,idx])
}
let homes=0
for(const [key] of tiles){
 const [i,j]=key.split(',').map(Number)
 for(const [id,x,,z,a,w,,d] of tile(i,j).meta){
   if(!(id>=24&&id<38||id>=50&&id<64)||w<.44||w>1.85||d<.46||d>2)continue
   if(x> -118&&x<800&&z> -1790&&z< -934)continue
   const seeded=random(Math.round(x*9817+z*461))
   const r=seeded(),pitch=1.6+seeded()*.91,ang=seeded()>.47
   const b={x,z,c:Math.cos(a),s:Math.sin(a),w:w*8,d:d*5.5,r,pitch,ang}
   for(let u=Math.floor((x-49)/144);u<=Math.floor((x+49)/144);u++)
   for(let v=Math.floor((z-49)/144);v<=Math.floor((z+49)/144);v++)insert(lots,u+','+v,b)
   homes++
 }
}
function smooth(x){const k=clamp(x);return k*k*(3-2*k)}
// Low-frequency contact beneath the steelwork and vehicles. The second
// channel already stores local shade. The ground shader applies the same
// amount on hardscape only where the district has off-street paving.
const shadeMap=new Map()
function shade(x,z,a,w,d,strength,falloff){
   const r=Math.hypot(w,d)+falloff+1
   for(let i=Math.floor((x-r)/144);i<=Math.floor((x+r)/144);i++)
   for(let j=Math.floor((z-r)/144);j<=Math.floor((z+r)/144);j++)
     insert(shadeMap,i+','+j,{x,z,c:Math.cos(a),s:Math.sin(a),w,d,strength,falloff,r})
}
for(const [,,x,z,w,d,a,bases]of JSON.parse(read('src/parking.json')).solar){
   shade(x,z,a,w*.5,d*.5,.45,4.8)
   for(const [,,x,z]of bases)shade(x,z,a,.36,.36,.72,.81)
}
for(const [,,,,x,,z,a]of JSON.parse(read('output/bays-study/placements.json')))
   shade(x,z,a,.73,1.96,.94,.84)
let cells=0
for(const key of new Set([...lots.keys(),...items.keys(),...shadeMap.keys()])){
 const [i,j]=key.split(',').map(Number)
 assert(index[key])
 const row=items.get(key)||[],size=146*146*2
 const field=Buffer.alloc(size+row.length*13)
 for(const b of lots.get(key)||[]){
    const dx=b.x-i*144+.5,dz=b.z-j*144+.5
    for(let y=Math.max(0,Math.ceil(dz-48));y<=Math.min(145,dz+48);y++)
    for(let x=Math.max(0,Math.ceil(dx-48));x<=Math.min(145,dx+48);x++){
        const u=(x-dx)*b.c+(y-dz)*b.s,v=-(x-dx)*b.s+(y-dz)*b.c
        const U=Math.abs(u)-b.w,V=Math.abs(v)-b.d
        if(U>9.4||V>(v<0?8:23))continue
        const k=2*(x+146*y)
        const amount=smooth((9.3-U)/5.3)*smooth(v<0?(8-V)/4:(23-V)/9)
        const shade=smooth((2.15-Math.max(U,V))/2.45)
        const stripe=Math.sin((b.ang?u:v)*b.pitch)
        const moisture=(.57+b.r*.38+.049*stripe)*amount
        field[k]=Math.max(field[k],Math.round(255*moisture))
        field[k+1]=Math.max(field[k+1],Math.round(255*shade))
    }
 }
 for(const b of shadeMap.get(key)||[]){
    const dx=b.x-i*144+.5,dz=b.z-j*144+.5
    for(let y=Math.max(0,Math.floor(dz-b.r));y<=Math.min(145,dz+b.r);y++)
    for(let x=Math.max(0,Math.floor(dx-b.r));x<=Math.min(145,dx+b.r);x++){
        const u=Math.abs((x-dx)*b.c+(y-dz)*b.s)-b.w
        const v=Math.abs(-(x-dx)*b.s+(y-dz)*b.c)-b.d
        const q=Math.max(u,v),k=2*(x+146*y)+1
        const occlusion=b.strength*smooth((b.falloff-q)/(b.falloff*1.42))
        field[k]=Math.max(field[k],Math.round(255*occlusion))
    }
 }
 if(!row.length&&!field.some(x=>x))continue
 for(const [n,[id,x,z,a]]of row.entries()){
    const k=size+13*n
    field[k]=id;field.writeFloatLE(x,k+1);field.writeFloatLE(z,k+5);field.writeFloatLE(a,k+9)
 }
 const bytes=deflateRawSync(field),head=Buffer.alloc(12)
 head.writeInt16LE(i);head.writeInt16LE(j,2);head.writeInt32LE(bytes.length,4);head.writeInt32LE(row.length,8)
 parts.push(head,bytes);cells++
}
const bin=Buffer.concat(parts)
write(root+'gardens.bin',bin)
write('output/apron-study/placed.json',JSON.stringify(roster))
console.log({homes,cells,bytes:bin.length,cars:roster.filter(s=>s[0]>=44).length,posts:roster.filter(s=>s[0]<44).length})
