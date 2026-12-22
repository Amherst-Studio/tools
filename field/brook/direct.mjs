import {readFileSync as read} from 'node:fs'
import {createHash} from 'node:crypto'
import {resolve} from 'node:path'
import {pathToFileURL as url} from 'node:url'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import assert from 'node:assert/strict'
const base='.source-versions/linden-pond-01',sha=b=>createHash('sha256').update(b).digest('hex')
const raw=read(base+'/Unity/Assets/Resources/Cherry.bytes')
assert.equal(sha(raw),'9110369b74845f2a75c427f77a11b433cf2b12895f2bb8f2544f679a93cb5b9b')
const cameras=read(base+'/scripts/field/hawthorn/homes.csv','utf8')
const root=process.cwd()
process.chdir(base)
const {height}=await import(url(resolve('scripts/graded-height.mjs')))
const {horizon}=await import(url(resolve('scripts/field/stroll/stone.mjs')))
height(725,-1114)
process.chdir(root)
const key='gables-8-front-',W=1920,H=1080
const shots=['in','out','return'].map(k=>cameras.split('\n').find(v=>v.startsWith(key+k+',')).split(',').slice(1).map(Number).map(Math.fround))
const spans=[[205707,207165],[287253,287769],[312955,313973]]
const color=76+(raw.length-76)/2
const asRGB=v=>Math.round(255*(v<.0031308?v*12.92:1.055*Math.pow(v,1/2.4)-.055)).toString(16).padStart(2,'0')
function kind(rgb){
 if(rgb==='63543a')return 'stem'
 if('b47b51 a25b3f cba56a b98877 a99562'.includes(rgb))return 'petal'
 if('5a6730 657734 9c7135 674924 735437'.includes(rgb))return 'leaf'
 if('66772e 75823b 99a34b 677735 485e36 596f43 6b7b40 465633'.includes(rgb))return 'hosta'
 throw Error(rgb)
}
function project([x,z,X,Z,eye,fov,t]){
 const y=height(x,z)+eye,dx=X-x,dy=height(X,Z)+t-y,dz=Z-z
 const s=Math.hypot(dx,dz),len=Math.hypot(s,dy),F=540/Math.tan(fov*Math.PI/360)
 return ([a,b,c])=>{
   a-=x;b-=y;c-=z
   const k=F*len/(a*dx+b*dy+c*dz)
   return [960+k*(-a*dz+c*dx)/s,540-k*(s*b-dy*(a*dx+c*dz)/s)/len,k]
 }
}
const faces=spans.flatMap(([a,b])=>Array.from({length:b-a},(_,i)=>{
 const read3=o=>[0,4,8].map(k=>raw.readFloatLE(o+36*(a+i)+k))
 const rgb=read3(color).map(asRGB).join('')
 const xyz=[76,88,100].map(o=>{const [x,y,z]=read3(o);return [x,y-height(x,z)+horizon(x,z,6,12),z]})
 return {idx:a+i,group:a,rgb,type:kind(rgb),xyz}
}))
const mask=new Map(),sets=new Map(),data=new Map()
function add(map,k,v){if(!map.has(k))map.set(k,new Set());map.get(k).add(v)}
let maxMotion=0,meanMotion=0
function raster(projector,f,i,write=true){
 const q=f.xyz.map(projector),[[X,Y,T],[a,b,D],[c,d,E]]=q
 if(i===0&&write)f.origin=q
 if(i===1&&write)for(let j=0;j<3;j++){
   const r=Math.hypot(q[j][0]-f.origin[j][0],q[j][1]-f.origin[j][1])
   maxMotion=Math.max(maxMotion,r);meanMotion+=r
 }
 const det=(a-X)*(d-Y)-(b-Y)*(c-X)/1
 if(Math.abs(det)<1e-7)return
 const area=Math.abs(det)/2,span=Math.max(Math.hypot(a-X,b-Y),Math.hypot(c-X,d-Y),Math.hypot(a-c,b-d))
 for(let y=Math.floor(Math.min(Y,b,d));y<Math.ceil(Math.max(Y,b,d));y++)
  for(let x=Math.floor(Math.min(X,a,c));x<Math.ceil(Math.max(X,a,c));x++){
   const u=x+.5-X,v=y+.5-Y
   const r=(u*(d-Y)-v*(c-X))/det,s=(v*(a-X)-u*(b-Y))/det
   if(r<0||s<0||r+s>1)continue
   const k=y*W+x,z=T+(D-T)*r+(E-T)*s
   if(write)add(sets,f.group,k)
   if(!mask.has(k)||mask.get(k).z<z)mask.set(k,{...f,z,area,alt:2*area/span})
 }
}
for(const i of [0,1])for(const face of faces)raster(project(shots[i]),face,i)
for(const [k,f]of mask){
 add(data,'all',k);add(data,f.type,k);add(data,f.alt<1?'subpixel':f.alt<2?'1–2px':'wide',k)
 const neighbors=[1,-1,W,-W].map(t=>mask.get(k+t))
 add(data,neighbors.some(x=>!x)?'silhouette':neighbors.some(x=>f.idx!==x.idx)?'internal edge':'interior',k)
}
console.log('projected motion px',meanMotion/(faces.length*3),maxMotion,'vertices',faces.length*3)
const ctx=createCanvas(W,H).getContext('2d')
const prefix=process.argv[2]||'output/linden-release-homes'
const A=[]
for(const suffix of ['in','out','return']){
 const img=await loadImage(read(prefix+'/'+key+suffix+'.png'))
 ctx.drawImage(img,0,0);A.push(ctx.getImageData(0,0,W,H).data)
}
const delta=(a,b,i)=>Math.max(...[0,1,2].map(j=>Math.abs(A[a][i*4+j]-A[b][i*4+j])))
const intensity=(i,k)=>.213*A[i][4*k]+.715*A[i][4*k+1]+.072*A[i][4*k+2]
const mean=arr=>arr.reduce((sum,x)=>sum+x,0)/arr.length
function describe(label,mask){
 const n=mask.size,p=Array.from(mask),stats={label,n}
 for(const [key,a,b]of [['cross',0,1],['back',1,2],['repeat',0,2]]){
  const diffs=p.map(k=>delta(a,b,k))
  stats[key]=+mean(diffs).toFixed(2)
  stats[key+'15']=diffs.filter(d=>d>15).length
 }
 stats.both=p.filter(k=>delta(0,1,k)>15&&delta(0,2,k)>15).length
 stats.dark=+mean(p.map(k=>intensity(2,k)-intensity(0,k))).toFixed(2)
 return stats
}
console.table([...sets,...data].map(([l,m])=>describe(l,m)))
const heads=[]
for(let i=0;i<faces.length;i++)if(faces[i].type==='stem'&&faces[i-1]?.type!=='stem'){
 assert.deepEqual(faces.slice(i,i+86).map(f=>f.type),[...Array(8).fill('stem'),...Array(36).fill('leaf'),...Array(42).fill('petal')])
 heads.push(i)
}
console.log(heads)
// Compact blossom core, using existing stems and outer floret anchors.
// The lower cone seats at the upper rod centre, so even the far surface
// never extends beyond the original x,y,z range.
const ring=[16,19,14,17,20,15,18,13]
function cores(faces){
 const mid=(a,b)=>a.map((x,i)=>Math.fround(Math.fround(x+b[i])*.5))
 const result=[]
 for(const head of heads){
   const node=mid(faces[head].xyz[2],faces[head+4].xyz[2])
   const first=head+44,src=faces[first+2]
   const center=i=>mid(faces[first+i*2].xyz[0],faces[first+i*2].xyz[1])
   const top=center(0)
   const outward=i=>{
     const middle=center(i),axis=[middle[0]-node[0],middle[2]-node[2]]
     const dot=q=>axis[0]*(q[0]-node[0])+axis[1]*(q[2]-node[2])
     const points=[...faces[first+i*2].xyz,...faces[first+i*2+1].xyz]
     const end=points.reduce((p,q)=>dot(p)>=dot(q)?p:q)
     return end
   }
   const bounds=faces.slice(head,head+86).flatMap(f=>f.xyz)
   for(let i=0;i<ring.length;i++){
     const a=outward(ring[i]),b=outward(ring[(i+1)%ring.length])
     for(const xyz of [[top,a,b],[node,b,a]]){
       const [p,q,r]=xyz
       for(const v of xyz)for(const k of [0,1,2])assert(Math.min(...bounds.map(u=>u[k]))<=v[k]&&v[k]<=Math.max(...bounds.map(u=>u[k])))
       const ny=(q[2]-p[2])*(r[0]-p[0])-(q[0]-p[0])*(r[2]-p[2])
       assert((p===top?ny:-ny)>.002)
       result.push({...src,idx:-1,xyz,type:'core'})
     }
   }
 }
 return result
}
const extra=cores(faces)
const count=s=>s.reduce((a,b)=>a+Number(b),0)
console.log('additional surfaces',extra.length)
const ord=project(shots[0])
const g=[...mask.keys()]
const asColor=hex=>.21*parseInt(hex.slice(0,2),16)+.72*parseInt(hex.slice(2,4),16)+.07*parseInt(hex.slice(4,6),16)
const variants=[]
for(const add of [false,true]){
 const pixels=[]
 for(let y=0;y<4;y++)for(let x=0;x<4;x++){
   const p=q=>{const [a,b,c]=ord(q);return [a+(x-1.5)/4,b+(y-1.5)/4,c]}
   mask.clear()
   for(const face of faces)raster(p,face,0,false)
   if(add)for(const face of extra)raster(p,face,0,false)
   const luma=new Map()
   for(const [k,f]of mask)luma.set(k,asColor(f.rgb))
   pixels.push(luma)
 }
 variants.push(pixels)
}
for(const [key,M] of [...sets,data.has('all')?['all',data.get('all')]:null,['petals',data.get('petal')]]){
 const rows=variants.map(v=>{
   const coverage=[],variation=[]
   for(const k of M){
     const rgb=v.map(s=>s.get(k)??95)
     const mu=mean(rgb)
     variation.push(Math.sqrt(mean(rgb.map(x=>(x-mu)**2))))
     coverage.push(mean(v.map(s=>+s.has(k))))
   }
   return {coverage:mean(coverage).toFixed(4),rms:mean(variation).toFixed(3),above15:count(variation.map(x=>x>15))}
 })
 console.log(key,JSON.stringify(rows))
}
// Independent replay of 9 drapes against original source and exact stem offsets.
const current=read(new URL('first/GablesGarden.cs',import.meta.url),'utf8')
const old=read(base+'/Unity/Assets/Amherst/GablesGarden.cs','utf8')
const original=current.replace(/        \/\/ The 4591 far heads[\s\S]*?        \/\/ Called immediately/,'        // Called immediately').replace(/            if\(packet==8\)\{\n                if\(n!=2992\*3\)[\s\S]*?            \/\/ Preserve source colours/,'            // Preserve source colours').replace('                if(packet==8)FillHydrangeas4591(part,n);\n','')
assert.equal(original,old,'Other source changed')
const declared=Array.from(current.matchAll(/Run\((\d+),(\d+)\);/g)).flatMap(m=>Array.from({length:+m[2]},(_,j)=>+m[1]+86*j))
assert.deepEqual(declared,heads)
assert.deepEqual(heads.length,23)
assert.equal(extra.length,368)
assert(current.includes('int far=n+23*16*3;'))
assert(current.indexOf('var close=UploadSurface(part,-3);')<current.indexOf('int far=n+23*16*3;'))
const area=([[x,y,z],[a,b,c],[u,v,w]])=>Math.hypot((b-y)*(w-z)-(c-z)*(v-y),(c-z)*(u-x)-(a-x)*(w-z),(a-x)*(v-y)-(b-y)*(u-x))*.5
const minArea=[],maxHeight=[]
for(const dx of [6,12,36])for(const dz of [6,12,36]){
 const variant=faces.map(face=>({...face,xyz:[0,12,24].map(k=>{
   const [x,y,z]=[0,4,8].map(i=>raw.readFloatLE(76+36*face.idx+k+i))
   return [x,Math.fround(horizon(x,z,dx,dz)+Math.fround(y-Math.fround(height(x,z)))),z]
 })}))
 const core=cores(variant)
 assert.equal(core.length,368)
 minArea.push(Math.min(...core.map(t=>area(t.xyz))))
 for(let i=0;i<23;i++){
   const tris=core.slice(16*i,16*i+16)
   const all=tris.flatMap(t=>t.xyz)
   const edges=new Map()
   for(const t of tris)for(let j=0;j<3;j++){
    const pair=[t.xyz[j].join(','),t.xyz[(j+1)%3].join(',')].sort().join('|')
    edges.set(pair,(edges.get(pair)||0)+1)
   }
   assert.equal(edges.size,24);assert(Array.from(edges.values()).every(n=>n===2))
   maxHeight.push(Math.max(...all.map(v=>v[1]))-Math.min(...all.map(v=>v[1])))
 }
}
console.log('9 drapes',minArea.length*extra.length,'added faces, min area',Math.min(...minArea),'max height',Math.max(...maxHeight),'m, byte delta',extra.length*3*34*9)
