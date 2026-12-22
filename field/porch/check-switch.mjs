// Inspect the Metal player from the repository root. Pass --control for
// the original Eastbank discontinuity or a capture prefix for a new pass.
// The masks reconstruct projected material coverage, not exact object IDs.
// Foreground trees, fog and the near garden can obscure the sampled surface.
import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {createHash} from 'node:crypto'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const {height}=await import(pathToFileURL(resolve('scripts/graded-height.mjs')))
const [prefix,root='.']=process.argv.slice(2)
const old=prefix==='--control'
assert(prefix,'Supply candidate capture prefix or --control')
const load=name=>read(join(root,'Unity/Assets/Resources',name+'.bytes'))

const ch=load('Cherry'),pack=load('LoopPackets'),hr=load('Hearth')
let at=12
for(let i=0;i<2;i++)at+=4+pack.readUInt32LE(at)*8
const first=pack.readUInt32LE(at+4)
assert.equal(pack.readUInt32LE(at+8),47641)
const w=1920,h=1080,N=w*h,ctx=createCanvas(w,h).getContext('2d')
const labels=['none','body','boards','slate','glass','steps','drive','walk','deck','gallery','supports']
const ids={0:1,'-1':2,'-10':3,'-8':4,'-30':5,'-2':6,'-17':7}
function mesh(data,off,n,part){
 const out=[]
 for(let i=0;i<part;i++){
   const p=off+i*36,id=Math.min(0,data.readFloatLE(p+36*n))
   out.push([id,...[0,12,24].map(j=>[0,4,8].map(k=>data.readFloatLE(p+j+k)))])
 }
 return out
}

const all=mesh(ch,76+first*36,(ch.length-76)/72,47641)
const fixed=(m,id=0)=>m.map(([k,...v])=>[id||ids[k]||1,...v])
const ho=8+hr.readUInt32LE(4),hn=hr.readUInt32LE(ho)/72
assert.equal(hn,9719)
const shell=[...fixed(all.slice(0,24336)),...fixed(all.slice(33798,36544),8),...fixed(mesh(hr,ho+4,hn,hn),9)]
// The clapboards were drawn by a separate renderer after promotion
// from group 0. Step treads and risers are the eight consecutive boxes
// created in return-home.mjs, all authored in group 0.
for(let k=0;k<688;k++){
 const p=24+k*44,f=hr.readUInt32LE(p+4)
 assert.equal(hr.readUInt32LE(p),2)
 assert.equal(shell[f][0],1)
 assert(hr.subarray(p+8,p+20).equals(ch.subarray(76+(first+f)*36,88+(first+f)*36)))
 shell[f][0]=2
}
for(let k=16222;k<16318;k++){
 assert.equal(shell[k][0],1)
 assert(shell[k].slice(1).every(([x,y,z])=>x>=660&&x<664&&z>=-1026&&z<=-1023))
 shell[k][0]=5
}
const near=fixed([...all.slice(24336,24391),...all.slice(44996,45168)])
assert.equal(near.filter(([n])=>n===6).length,172)
assert.equal(near.filter(([n])=>n===7).length,55)
const lot=[]
if(!old){
 const pr=load('PorchDistance')
 assert.deepEqual(Array.from({length:6},(_,i)=>pr.readUInt32LE(i*4)),[0x31435250,24336,33798,36544,44996,47641])
 for(let i=24;i<pr.length;){
  const bytes=pr.readUInt32LE(i),n=bytes/72
  assert(Number.isInteger(n)&&n>0)
  lot.push(fixed(mesh(pr,i+4,n,n),lot.length===9?10:0))
  i+=4+bytes
 }
 assert.equal(lot.length,10)
}
function projection([x,z,X,Z,h,f,t]){
 const y=height(x,z)+h,dy=height(X,Z)+t-y,dx=X-x,dz=Z-z
 const D=Math.hypot(dx,dy,dz),s=Math.hypot(dx,dz),focus=540/Math.tan(f*Math.PI/360)
 return ([a,b,c])=>{
  a-=x;b-=y;c-=z
  const r=(a*dx+b*dy+c*dz)/D,d=focus/r
  return [960+d*(-a*dz+c*dx)/s,540-d*(s*b-dy*(a*dx+c*dz)/s)/D,r]
 }
}
async function view(dir,name,eye){
 const proj=projection(eye),axis=d=>Math.abs(d)<504?0:Math.abs(d)<1296?1:2
 const [i,j]=eye.slice(0,2).map(v=>Math.floor(v/144))
 const grid=Math.max(Math.abs(i-4),Math.abs(j+8))>3?
  axis(701-i*144-72)+3*axis(-1024-j*144-72):-1

 const order=new Uint8Array(N),depth=new Float32Array(N).fill(Infinity)
 const ground=grid<0||old?near:[...lot[grid],...lot[9]]
 for(const [id,...v]of [...ground,...shell]){
   const [a,b,c]=v.map(proj)
   const det=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
   if(Math.abs(det)<1e-4)continue
   const x1=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),x2=Math.min(w-1,Math.max(a[0],b[0],c[0]))
   const y1=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),y2=Math.min(h-1,Math.max(a[1],b[1],c[1]))
   for(let y=y1;y<=y2;y++)for(let x=x1;x<=x2;x++){
     const r=x+.5-c[0],s=y+.5-c[1]
     const u=((b[1]-c[1])*r+(c[0]-b[0])*s)/det,v=((c[1]-a[1])*r+(a[0]-c[0])*s)/det
     if(u<0||v<0||u+v>1)continue
     const i=x+y*w,z=1/(u/a[2]+v/b[2]+(1-u-v)/c[2])
     if(z<depth[i]){depth[i]=z;order[i]=id}
   }
 }
 const img=await loadImage(read(dir+'/'+name+'.png'))
 assert(img.width===w&&img.height===h)
 ctx.drawImage(img,0,0)
 const rgba=ctx.getImageData(0,0,w,h).data
 return {rgba,order,grid}
}

const stats=()=>({n:0,sum:0,over:0,a:new Uint32Array(511),b:new Uint32Array(511)})
function sample(t,A,B,j){
 const i=4*j
 const e=Math.max(Math.abs(A[i]-B[i]),Math.abs(A[i+1]-B[i+1]),Math.abs(A[i+2]-B[i+2]))
 t.sum+=e;t.over+=e>15;t.n++
 t.a[255+A[i+2]-A[i]]++
 t.b[255+B[i+2]-B[i]]++
}
function median(a,n){
 let k=0
 for(let i=0;i<a.length;i++){k+=a[i];if(k>n/2)return i-255}
}
const table=[],issues=[]
function row(set,angle,region,t){
 const {sum,over,a,b,n}=t
 table.push({set,angle,region,n,mean:+(sum/n).toFixed(3),p15:+(over/n).toFixed(6),tone:median(a,n),other:median(b,n)})
}
function area(set,angle,region,[x0,y0,x1,y1],A,B){
 const t=stats()
 for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)sample(t,A.rgba,B.rgba,y*w+x)
 row(set,angle,region,t)
}
function classes(set,angle,A,B){
 const a=A.order,b=B.order,totals=labels.map(stats)
 for(let i=w+1;i<N-w-1;i++){
   const k=a[i]
   if(!k||k!==b[i]||k!==a[i-1]||k!==b[i-1]||k!==a[i+1]||k!==b[i+1]||
      k!==a[i-w]||k!==b[i-w]||k!==a[i+w]||k!==b[i+w])continue
   sample(totals[k],A.rgba,B.rgba,i)
 }
 for(const [k,t]of totals.entries())if(t.n>50)row(set,angle,labels[k],t)
}
// Exposed skirting under the bottom tread. This region used to show
// through to grass or the walk at the northern 3 -> 4 grid crossing.
function skirt(A){
 const v=A.rgba
 let yes=0,n=0
 for(let y=750;y<803;y++)for(let x=800;x<958;x++){
   const p=(y*w+x)*4,r=v[p],g=v[p+1],b=v[p+2]
   yes+=r>g+5&&r>b+4&&g>=45&&g<100
   n++
 }
 return yes/n
}
// Two exposed columns directly below the lower rear deck rail. Only the
// added lower 7 or 8 pixels distinguish the extended foot from a stump.
function ends(A){
 return [[539,596],[706,624]].map(([x,y])=>{
    let light=0
    for(let j=y;j<y+3;j++)for(let i=x-2;i<=x+2;i++){
       const p=4*(j*w+i)
       if(A.rgba[p]>155&&A.rgba[p+1]>155&&A.rgba[p+2]>140)light++
    }
    return light/15
 })
}
let fitted=0,posts=[]
const hash={
 detail:'3603452c9bd527e7f2d405e27cf03c4e0304448e5cd29012f3dab34842fb0071',
 loop:'b87f5ea1518e23861328a338bfccd16fa6eb89a882dc8797ae7f177faa0f464b',
 paving:'4f78f4f1fca0c59d9ef7d35821b3173d220bc2e36763623fbf6fec54bb1b9b16',
 steps:'61d343b9a2f81dc0ea13234ad27e11f68dc10395429ce8178ca392ecf947c1e9'
}
for(const [set,stamp] of Object.entries(hash)){
 const dir=(old?(set==='detail'?'output/eastbank-release':'output/porchlight-before'):prefix)+'-'+set
 const csv=read(set==='detail'?'scripts/field/east/detail.csv':new URL(set+'.csv',import.meta.url),'utf8')
 assert.equal(createHash('sha256').update(csv).digest('hex'),stamp)
 const log=read(dir+'/game.log','utf8'),run=read(dir+'/run.txt','utf8')
 assert(/^AMHERST device .* Metal 1920x1080 offscreen=True/m.test(run))
 assert(!/Shader error:|^ERROR: Shader|Exception:|AMHERST failed|Unhandled Exception/m.test(log))
 const name=log.match(/^Mono path\[0\] = '.*\/([^/]+)\.app\/Contents\/Resources\/Data\/Managed'/m)?.[1]
 if(old)assert.equal(name,'Amherst Eastbank')
 else if(prefix==='output/stroll-release')assert.equal(name,'Amherst Stroll')
 else if(prefix==='output/stroll-fix')assert.equal(name,'Amherst Streetside')
 else if(prefix==='output/bend-release')assert.equal(name,'Amherst Bend')
 else assert.match(name,/^Amherst Porchlight/)
 for(const angle of set==='steps'?['front','back']:set==='detail'?['north']:['north','east']){
   const rows=csv.trim().split('\n').filter(s=>s.split(',')[0].endsWith(angle))
   assert.equal(rows.length,set==='paving'?3:2)
   const capture=s=>{const [id,...v]=s.split(',');return view(dir,id,v.map(Number))}
   const A=await capture(rows[0]),B=await capture(rows[1])
   if(set==='loop'||set==='detail')assert(A.grid===B.grid&&A.grid>0)
   else assert(Math.min(A.grid,B.grid)===-1&&Math.max(A.grid,B.grid)===(angle==='east'?1:3))
   if(set==='detail'){
     area(set,angle,'175',[1570,461,1876,550],A,B)
     area(set,angle,'4571',[899,430,1123,602],A,B)
   }else classes(set,angle,A,B)
   if(angle==='front')fitted=skirt(B)
   if(angle==='back')posts=ends(A)
   if(rows[2])area(set,angle,'return',[0,0,w,h],A,await capture(rows[2]))
 }
}
console.table(table)
console.log('Far front and rear support fractions',fitted,posts)
const get=(set,angle,region)=>{
 const r=table.find(t=>t.set===set&&t.angle===angle&&t.region===region)
 assert(r,'Missing projected sample '+[set,angle,region])
 return r
}
function check(set,angle,region,n,p15=.1,mean=7,tone=6){
 const r=get(set,angle,region)
 if(!(r.n>=n&&r.p15<p15&&r.mean<mean&&Math.abs(r.tone-r.other)<=tone))issues.push(r)
}
const original=get('detail','north','175')
assert.equal(original.n,27234)
check('detail','north','4571',38528,.04,5)
if(!old)check('detail','north','175',27234)
for(const a of ['north','east']){
  if(old){
    for(const k of ['body','boards','slate','steps','drive','walk','deck','gallery'])
      assert(get('loop',a,k).p15>.2,'Expected the old proxy to remove '+k+' from '+a)
  }else{
    for(const [k,n]of Object.entries({body:50000,boards:5000,slate:50000,steps:600,glass:650,drive:30000,walk:4000,deck:700,gallery:1800,supports:4000}))
      check('loop',a,k,n,.10,7,k==='steps'?10:6)
  }
  // At the cell boundary the grade of the distant terrain differs from
  // the near one. Compare the overlapping cores and pavement tone.
  check('paving',a,'drive',100000,.24,12,5)
  check('paving',a,'walk',11000,.28,15,6)
  check('paving',a,'slate',160000,.04,4)
  check('paving',a,'body',90000,.1,7)
  check('paving',a,'steps',2500,.06,5)
  check('paving',a,'return',N,.025,4)
  const r=get('paving',a,'drive')
  assert(Math.min(r.tone,r.other)>=5,'Expected cool, dark asphalt')
}
check('steps','front','steps',17000)
check('steps','front','gallery',9500)
check('steps','back','deck',240000)
for(const a of ['front','back']){
 check('steps',a,'boards',40000)
 check('steps',a,'glass',17000)
}
assert.deepEqual(issues,[])
assert.equal(posts.length,2)
if(old){
 assert(Math.abs(original.p15-.825439)<.0001)
 assert([fitted,...posts].every(v=>v<.15))
 console.log('Verified Eastbank negative control. 175 and both rear extensions absent at the relevant cutoffs.')
}else{
 assert([fitted,...posts].every(v=>v>.85),'Missing front skirting or rear post extensions')
 console.log('175 continuity passed at 795 m and across both 3/4 cell boundaries.')
}

