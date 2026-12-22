// Fixed GableTour cameras. Project the proposed packed 4591 to define all
// face samples before examining the PNGs. RGB tests address continuity and
// registration, not the aesthetic or historical accuracy of inferred finishes.
import {readFileSync as read} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import assert from 'node:assert/strict'
const argv=process.argv.slice(2),flag=n=>argv.includes(n),arg=(n,d)=>flag(n)?argv[argv.indexOf(n)+1]:d
const control=arg('--before','output/hawthorn-before-homes'),candidate=arg('--after','output/hawthorn-release-homes')
const name=arg('--app','Hawthorn'),sha=b=>createHash('sha256').update(b).digest('hex')
const bytes=read(arg('--packet','Unity/Assets/Resources/Cherry.bytes'))
assert.equal(sha(bytes),'9110369b74845f2a75c427f77a11b433cf2b12895f2bb8f2544f679a93cb5b9b','4591 candidate')
const csv=read(new URL('homes.csv',import.meta.url))
assert.equal(sha(csv),'a79522e35913745d9963608a5a667af5bc8572bdbf3630a75edeb08a3a336a0d','fixed camera locations')
const cam=new Map(csv.toString().trim().split('\n').map(r=>{const [key,...v]=r.split(',');return [key,v.map(Number).map(Math.fround)]}))
assert.equal(cam.size,14)
assert(!process.env.AMHERST_GRADE_INPUT,'Use calibrated grade')
const {height}=await import(pathToFileURL(resolve('scripts/graded-height.mjs')))
const w=960,h=540,W=w*2,H=h*2
const offset=4+8*bytes.readUInt32LE(0),stride=(bytes.length-offset)/2
assert.equal(offset,76);assert.equal(stride,314039*36)
const tile=j=>new Float32Array(bytes.buffer,bytes.byteOffset+offset+stride*j+174614*36,35371*9)
const points=tile(0),uv=tile(1)
const names=['visible','slate','siding','glass','steps','base','door','drive','walk','trim','yard','stack']
function group(i){
 const tag=uv[i*9]
 if(i>=29130)return tag===-2?7:tag===-17?8:10
 if(tag===-10)return 1
 if(tag===-1)return 2
 if(tag===-8)return 3
 if(i>=14540&&i<16120)return 4
 if(tag===-15)return 11
 if(i>=768&&i<14540&&Math.abs(tag-.2541521)<1e-6)return 5
 if(i>=27916)return 6
 return 9
}
const totals=new Uint32Array(names.length)
for(let i=0;i<35371;i++){
 totals[group(i)]++
 if(group(i)===1)for(const j of [2,5,8])assert(uv[i*9+j]>=.03&&uv[i*9+j]<=.9)
}
assert.deepEqual(Array.from(totals).slice(1,9),[77,6322,72,1580,166,1214,217,46])
// Double-sided perspective z-buffer of the candidate. Clip faces that
// straddle the near plane. Same x, -z basis as FrontView and its LookAt.
// Stroll/Bend visibility at the two long lenses follows the published
// Horizon cell. Use the BFR2 buffers verbatim for the projected grades.
const bfr=read(arg('--fronts','Unity/Assets/Resources/BendFronts.bytes'))
assert.equal(sha(bfr),'b967350c1e60e7372234ce023e035f0ffdbfa51f1712b86d1ed07c7649602a05')
assert.equal(bfr.toString('ascii',0,4),'BFR2')
let at=8
function word(){at+=4;return bfr.readInt32LE(at-4)}
function chunk(){
 const size=word()
 assert(Number.isInteger(size/72))
 const p=new Float32Array(bfr.buffer,bfr.byteOffset+at,size/8)
 at+=size
 return p
}
const rows=Array.from({length:bfr.readInt32LE(4)},()=>{
 const [cx,cz,hx,hz,tag]=Array.from({length:5},word)
 return {hx,hz,tag,data:Array.from({length:10},chunk)}
})
for(let i=0;i<4;i++)chunk()
assert.equal(at,bfr.length)
const axis=d=>Math.abs(d)<504?0:Math.abs(d)<1296?1:2
const cellCenter=p=>Math.floor(p/144)*144+72
function samples([x,z,X,Z,lift,degrees,target]){
 const y=height(x,z)+lift,dx=X-x,dz=Z-z,dy=height(X,Z)+target-y
 const s=Math.hypot(dx,dz),D=Math.hypot(s,dy),F=h/2/Math.tan(degrees*Math.PI/360)
 const slots=new Uint8Array(w*h),depth=new Float64Array(w*h)
 function local(i,pts=points){
  const a=pts[i]-x,b=pts[i+1]-y,c=pts[i+2]-z
  return [(c*dx-a*dz)/s,(s*b-dy*(a*dx+c*dz)/s)/D,(a*dx+b*dy+c*dz)/D]
 }
 const project=([a,b,c])=>[w/2+F*a/c,h/2-F*b/c,1/c]
 const raster=(k,[x,y,z],[X,Y,Z],[u,v,q])=>{
   const a=X-x,b=Y-y,c=u-x,d=v-y,det=a*d-b*c
   if(Math.abs(det)<1e-8)return
   const i0=Math.max(0,Math.floor(Math.min(x,X,u))),i1=Math.min(w-1,Math.ceil(Math.max(x,X,u)))
   const j0=Math.max(0,Math.floor(Math.min(y,Y,v))),j1=Math.min(h-1,Math.ceil(Math.max(y,Y,v)))
   for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
     const dx=i+.25-x,dy=j+.25-y,r=(dx*d-dy*c)/det,t=(dy*a-dx*b)/det
     if(r<0||t<0||r+t>1)continue
     const p=j*w+i,inv=z+r*(Z-z)+t*(q-z)
     if(inv>depth[p]){depth[p]=inv;slots[p]=k}
   }
 }
 function emit(kind,tri){
   if(tri.every(p=>p[2]<.03))return
   if(tri.some(p=>p[2]<.03)){
    const clip=[]
    for(let j=0;j<3;j++){
     const a=tri[j],b=tri[(j+1)%3]
     if(a[2]>=.03)clip.push(a)
     if((a[2]<.03)!=(b[2]<.03))clip.push(a.map((x,t)=>x+(b[t]-x)*(.03-a[2])/(b[2]-a[2])))
    }
    tri=clip
   }
   const p=tri.map(project)
   for(let j=2;j<p.length;j++)raster(kind,p[0],p[j-1],p[j])
 }
 const far=degrees<2,cx=cellCenter(x),cz=cellCenter(z)
 function nodes(c,lo,hi){
  const grid=[]
  for(let q=lo;q<=hi;){
   grid.push(q)
   q+=far?[6,12,36][axis(q+.001-c)]:3
  }
  return grid
 }
 const xs=nodes(cx,684,756),zs=nodes(cz,-1152,-1080)
 const terrain=xs.map(a=>zs.map(b=>local(0,[a,height(a,b)-(far?.54:0),b])))
 for(let i=1;i<xs.length;i++)for(let j=1;j<zs.length;j++){
   const A=terrain[i-1][j-1],B=terrain[i][j-1],C=terrain[i-1][j],D=terrain[i][j]
   emit(10,[A,B,C]);emit(10,[C,B,D])
 }
 for(let i=0;i<(far?29130:35371);i++)emit(group(i),[local(i*9),local(i*9+3),local(i*9+6)])
 if(far)for(const {hx,hz,tag,data} of rows){
   const road=data[1+axis(hx*72+36-cx)+3*axis(hz*72+36-cz)]
   for(let i=0;i<road.length;i+=9){
     // These two isolated approaches share no drive bounds with any
     // other property under either tag. Include cheek shadows as occluders.
     const X=(road[i]+road[i+3]+road[i+6])/3,Z=(road[i+2]+road[i+5]+road[i+8])/3
     if(X<705.87||X>723.87||Z< -1128.48||Z> -1094.05)continue
     emit(tag===-2?7:tag===-17?8:10,[local(i,road),local(i+3,road),local(i+6,road)])
   }
 }
 const sets=names.map(()=>[])
 for(let j=1;j<h-1;j++)for(let i=1;i<w-1;i++){
   const k=j*w+i,part=slots[k]
   if(!part||part===10)continue
   const p=8*(j*W+i)
   sets[0].push(p)
   if(slots[k-w]===part&&slots[k+w]===part&&slots[k-1]===part&&slots[k+1]===part)sets[part].push(p)
 }
 return sets.map(v=>Uint32Array.from(v))
}
const masks=new Map()
for(const [id,eye] of cam){
 if(id.endsWith('-return')||id.endsWith('-out'))continue
 const pack=samples(eye)
 masks.set(id,pack)
 if(flag('--geometry'))console.log(id,...pack.map((v,i)=>names[i]+'='+v.length))
}
if(flag('--geometry'))process.exit(0)
const baseline=flag('--control')
const ctx=createCanvas(W,H).getContext('2d')
const violations=[]
function require(condition,why){if(!condition)violations.push(why)}
function run(dir,app){
 const log=read(dir+'/game.log','utf8'),report=read(dir+'/run.txt','utf8')
 assert(log.includes('/Amherst '+app+'.app/Contents/Resources/Data/Managed'),dir+' does not identify '+app)
 assert.match(report,/^AMHERST device .* Metal 1920x1080 offscreen=True .*ValleyHDRP/m)
 assert.doesNotMatch(log,/Shader error:|^ERROR: Shader|Exception:|AMHERST failed|Unhandled Exception|AMHERST FilteredPaint fallback/m)
}
run(control,'Gables')
if(!baseline)run(candidate,name)
async function frame(dir,id){
 const img=await loadImage(read(dir+'/'+id+'.png'))
 assert.deepEqual([img.width,img.height],[W,H],id)
 ctx.drawImage(img,0,0)
 return ctx.getImageData(0,0,W,H).data
}
const rounded=x=>+x.toFixed(5)
function diff(A,B,indices){
 let total=0,n15=0
 for(const i of indices){
  const v=Math.max(Math.abs(A[i]-B[i]),Math.abs(A[i+1]-B[i+1]),Math.abs(A[i+2]-B[i+2]))
  total+=v
  if(v>15)n15++
 }
 return {mean:rounded(total/indices.length),p15:rounded(n15/indices.length)}
}
function stats(image,indices){
 const hist=new Uint32Array(256);let magenta=0,black=0,white=0
 for(const i of indices){
  const r=image[i],g=image[i+1],b=image[i+2]
  hist[(54*r+183*g+19*b)>>8]++
  if(r>=230&&b>=230&&g<35)magenta++
  if(Math.max(r,g,b)<3)black++
  if(Math.min(r,g,b)>252)white++
 }
 const quantile=t=>{let x=0;for(let k=0;k<256;k++)if((x+=hist[k])>=indices.length*t)return k}
 return {q5:quantile(.05),q50:quantile(.50),q95:quantile(.95),magenta,clipped:rounded((black+white)/indices.length)}
}
const groups=[
 [7,1,2],[8,6,3],[6,3,8],[6,7,2],[2,3,5,11],[1,2,3],[4,5,2],[4,5,2],
 [1,2,3,6,7,8],[4,5,1]]
const all=[]
for(const [j,[id,mask]] of Array.from(masks).entries()){
 const controlPixels=await frame(control,id)
 const pixels=baseline?controlPixels:await frame(candidate,id)
 const parts=[]
 for(const k of [0,...groups[j]]){
  const ids=mask[k]
  assert(ids.length>=1000,id+' projected area '+names[k])
  const s=stats(pixels,ids)
  const change=diff(controlPixels,pixels,ids)
  const result={id,part:names[k],samples:ids.length,...s,...change}
  require(!s.magenta&&s.clipped<.06&&s.q95>s.q5,id+' '+names[k]+' bad exposure, fallback or no variation '+JSON.stringify(s))
  if(!baseline&&k===0)require(change.p15>.1&&change.mean>6,id+' still resembles the old assembly '+JSON.stringify(change))
  all.push(result);parts.push(names[k]+'='+s.q5+'/'+s.q50+'/'+s.q95)
 }
 console.log(id,parts.join(' '),'Δ15 vs Gables',all.at(-groups[j].length-1).p15)
}
const checks=[]
for(const [partIndex,side] of [[8,'front'],[9,'landing']]){
 const key='gables-8-'+side+'-',near=key+'in',far=key+'out',back=key+'return',first=side==='front'?near:far
 const m=masks.get(near)
 assert.deepEqual(cam.get(first),cam.get(back))
 for(const id of [near,far]){
  const [x,z]=cam.get(id)
  assert(Math.abs(Math.hypot(x-674,z+1075)-(id===near?794.9:795.1))<.0002)
 }
 for(const dir of baseline?[control]:[control,candidate]){
  const A=await frame(dir,near),B=await frame(dir,far),R=await frame(dir,back)
  for(const k of [0,...groups[partIndex]]){
   const change=diff(A,B,m[k]),ret=diff(first===near?A:B,R,m[k])
   const result={app:dir===control?'Gables':name,side,part:names[k],n:m[k].length,...change,rep:ret.mean,rep15:ret.p15}
   checks.push(result)
   require(change.mean<5&&change.p15<.06,'795 m change '+JSON.stringify(result))
   require(ret.mean<4&&ret.p15<.04,'return change '+JSON.stringify(result))
  }
 }
}
console.table(checks)
assert.deepEqual(violations,[])
console.log(baseline?'Gables controls verified for the measured 4591 cameras.':'4591 camera, 795 m material and return checks passed. Inspect the native shots for occlusion and art judgments.')
