// Signed 1080p GableTour pairs. The cell edges select ground drapes, while
// the 795 m switch historically replaced this residence by a generic kit.
// Supply a run prefix like output/eastbank-trial, plus optional asset root.
// --control uses the old Ridgewalk captures as a required failure.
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
const ch=load('Cherry'),east=load('East')
assert.equal(east.readUInt32LE(),0x31534145)
const [end,deck,after,parcel]=[4,8,12,16].map(k=>east.readUInt32LE(k))
const w=1920,h=1080,N=w*h
const ctx=createCanvas(w,h).getContext('2d')
const layer={0:'body','-1':'boards','-10':'slate','-8':'glass','-30':'steps','-2':'drive','-17':'walk'}
function mesh(data,off,n,part){
 const out=[]
 for(let i=0;i<part;i++){
   const p=off+i*36,id=Math.min(0,data.readFloatLE(p+36*n))
   out.push([id,...[0,12,24].map(j=>[0,4,8].map(k=>data.readFloatLE(p+j+k)))])
 }
 return out
}
const all=mesh(ch,76,(ch.length-76)/72,parcel)
const shell=[...all.slice(0,end),...all.slice(deck,after)]
const near=all.slice(end,deck).filter(([id])=>id===-2||id===-17)
const lot=[]
for(let i=20;i<east.length;){
 const size=east.readUInt32LE(i)
 lot.push(mesh(east,i+4,size/72,size/72));i+=4+size
}
assert.equal(lot.length,9)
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
 const order=Array(N).fill(null),depth=new Float32Array(N).fill(Infinity)
 for(const [id,...v]of [...(grid<0?near:lot[grid]),...shell]){
   const p=v.map(proj),X=p.map(t=>t[0]),Y=p.map(t=>t[1])
   const [a,b,c]=p
   const det=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
   if(Math.abs(det)<1e-4)continue
   for(let y=Math.floor(Math.min(...Y));y<=Math.max(...Y);y++)
   for(let x=Math.floor(Math.min(...X));x<=Math.max(...X);x++){
     const r=x+.5-c[0],s=y+.5-c[1]
     const u=((b[1]-c[1])*r+(c[0]-b[0])*s)/det,v=((c[1]-a[1])*r+(a[0]-c[0])*s)/det
     if(u<0||v<0||u+v>1||x<0||x>=w||y<0||y>=h)continue
     const i=x+y*w,z=1/(u/a[2]+v/b[2]+(1-u-v)/c[2])
     if(z<depth[i]){depth[i]=z;order[i]=layer[id]}
   }
 }
 const img=await loadImage(read(dir+'/'+name+'.png'))
 assert(img.width===w&&img.height===h)
 ctx.drawImage(img,0,0)
 const rgba=ctx.getImageData(0,0,w,h).data
 return {rgba,order,grid}
}
const median=a=>a.sort((a,b)=>a-b)[a.length>>1]
const table=[],problems=[]
const hashes={
 detail:'3603452c9bd527e7f2d405e27cf03c4e0304448e5cd29012f3dab34842fb0071',
 distance:'f56eac88180a745a14eb5ab7a2bcdae25aa407d493d3ee653a4d80d21fbe332f',
 drape:'82c87d34269f7e901b4804d8782e8dc2d4b790d85bcd3307bba8cb8fefb2e060'
}
for(const [set,hash] of Object.entries(hashes)){
 const dir=(old?'output/east-before':prefix)+'-'+set
 const log=read(dir+'/game.log','utf8')
 assert(/^AMHERST device .* Metal 1920x1080 offscreen=True/m.test(log))
 assert(!/Shader error:|^ERROR: Shader|Exception:|AMHERST failed|Unhandled Exception/m.test(log))
 const csv=read('scripts/field/east/'+set+'.csv','utf8')
 assert.equal(createHash('sha256').update(csv).digest('hex'),hash)
 for(const angle of ['north','east']){
   const pair=csv.trim().split('\n').filter(line=>line.split(',')[0].endsWith(angle))
   assert.equal(pair.length,2)
   const views=await Promise.all(pair.map(line=>{
     const [name,...args]=line.split(',')
     return view(dir,name,args.map(Number))
   }))
   const [A,B]=views
   if(set==='detail')assert(A.grid===B.grid&&A.grid>0)
   else assert(Math.min(A.grid,B.grid)===-1&&Math.max(A.grid,B.grid)===(angle==='north'?3:1))
   const regions=set==='drape'?['slate','drive','walk']:['slate','boards','glass']
   for(const region of regions){
     const cores=[]
     for(let j=0;j<N;j++)if(B.order[j]===region&&A.order[j]===region&&
        [-1,1,w,-w].every(k=>A.order[j+k]===region&&B.order[j+k]===region))cores.push(j)
     if(cores.length<50)continue
     const delta=cores.map(j=>Math.max(...[0,1,2].map(i=>Math.abs(A.rgba[j*4+i]-B.rgba[j*4+i]))))
     const avg=delta.reduce((a,b)=>a+b)/delta.length
     const frac=delta.filter(v=>v>15).length/delta.length
     const tone=views.map(({rgba:d})=>median(cores.map(k=>d[4*k+2]-d[4*k])))
     table.push({set,angle,region,pixels:cores.length,mean:+avg.toFixed(2),p15:+frac.toFixed(4),tone})
   }
 }
}
console.table(table)
assert.equal(table.length,18)
for(const row of table){
 const {set,region,angle,pixels,mean,p15,tone}=row
 const fail=why=>problems.push([set,angle,region,why])
 if(region==='drive'){
   if(pixels<70000||Math.min(...tone)<5||Math.abs(tone[0]-tone[1])>5||mean>12||p15>.24)
     fail('missing or recolored asphalt')
 }else if(region==='walk'){
   // The grade lowers with the distant terrain, so permit the expected
   // vertical shift and check the overlap only. Foreground canopy covers
   // part of the path in the north. Check the east view independently.
   if(pixels<5800||Math.abs(tone[0]-tone[1])>9||mean>21||p15>.5)
     fail('entry walk not retained')
 }else{
   if(pixels<(region==='glass'?750:14000)||mean>7||p15>.115||Math.abs(tone[0]-tone[1])>6)
     fail('surface discontinuity')
 }
}
if(old){
 for(const angle of ['north','east']){
   const found=problems.filter(r=>r[0]==='detail'&&r[1]===angle)
   assert(found.some(r=>r[2]==='slate')&&found.some(r=>r[2]==='glass'),'Inactive legacy kit escaped negative control')
 }
 console.log('Control only. Detected legacy replacement on both 795 m views.')
}else assert.deepEqual(problems,[])
