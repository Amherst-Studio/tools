// Compare GableTour native frames at 794.9 <-> 795.1 m. Run from project root.
// Source classes and the z-buffer are frozen to signed Bend's decoded triangles.
// No pixels selected by color, candidate visibility, or magnitude of change.
import {readFileSync as read} from 'node:fs'
import {createHash} from 'node:crypto'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import assert from 'node:assert/strict'

const [prefix,...flags]=process.argv.slice(2)
const control=prefix==='--control',stair=flags.includes('--stair')
assert(prefix,'Pass --control or output/gables-release')
const base='output/gables-before'
const sha=b=>createHash('sha256').update(b).digest('hex')
const root=process.cwd()
const sites=read('scripts/field/bend/distance/counts.json')
assert.equal(sha(sites),'e6d1099b1ad408bc43c2e254cf0a2fa7c688dbc95d3c21b620ba1b13e2d456c4')
const houses=JSON.parse(sites).filter(d=>d.sha)
assert.deepEqual(houses.map(d=>d.packet),[1,3,4,5,6,7,8])

// Resolve even the relative survey/height inputs in the old snapshot.
assert(!process.env.AMHERST_GRADE_INPUT,'Unset AMHERST_GRADE_INPUT')
process.chdir('.source-versions/bend-release-01')
const {height}=await import(pathToFileURL(resolve('scripts/graded-height.mjs')))
const pack=read('Unity/Assets/Resources/Cherry.bytes')
assert.equal(sha(pack),'e0f6da1d27eced124e85efc3f2827f65508f439e0a35423ea21cba1475643796')
height(674,-1075)
process.chdir(root)
const start=4+8*pack.readUInt32LE(),color=start+(pack.length-start)/2
const fov={}
for(const [s,digest]of [
 ['front','c4c328322d86c4145911bb91f62689119bc8a031559cb98cbee7b6a1558d5acb'],
 ['deck','84ad6fe5d0848b1074ebb52d62be70c84a894152a76960d26c6cbacc1965811c'],
 ...(stair?[['stair','9959475814e0a55ac5abb90cd31f7c79ce8d8ec5e267a073cf01e1329baa3bfe']]:[])
]){
 const bytes=read(new URL(s+'.csv',import.meta.url))
 assert.equal(sha(bytes),digest,s)
 for(const row of bytes.toString().trim().split('\n')){
   const [key,...parts]=row.split(',')
   const eye=parts.map(Number).map(Math.fround)
   assert.equal(eye.length,7)
   const r=key.endsWith('-return')?s==='front':key.endsWith('-in')
   assert(Math.abs(Math.hypot(eye[0]-674,eye[1]+1075)-(r?794.9:795.1))<.0002,key)
   fov[key]=eye
 }
}
const W=1920,H=1080,ctx=createCanvas(W,H).getContext('2d')
const seen=new Set()
async function frame(side,key,k=base){
 const d=k+'-'+side
 if(!seen.has(d)){
   const log=read(d+'/game.log','utf8'),run=read(d+'/run.txt','utf8')
   assert.match(run,/^AMHERST device .* Metal 1920x1080 offscreen=True/m)
   const name=k===base?'Bend':'Gables'
   assert(log.includes('/Amherst '+name+'.app/Contents/Resources/Data/Managed'),d)
   assert(!/Shader error:|^ERROR: Shader|Exception:|AMHERST failed|Unhandled Exception|AMHERST FilteredPaint fallback/m.test(log),d)
   seen.add(d)
 }
 const img=await loadImage(read(d+'/'+key+'.png'))
 assert.deepEqual([img.width,img.height],[W,H],key)
 ctx.drawImage(img,0,0)
 return ctx.getImageData(0,0,W,H).data
}
function projector([x,z,X,Z,lift,angle,t]){
 const y=height(x,z)+lift,dx=X-x,dz=Z-z,dy=height(X,Z)+t-y
 const s=Math.hypot(dx,dz),D=Math.hypot(s,dy),F=540/Math.tan(angle*Math.PI/360)
 return ([a,b,c])=>{
    a-=x;b-=y;c-=z
    const inv=D/(a*dx+b*dy+c*dz),q=inv*F
    return [W*.5+q*(c*dx-a*dz)/s,H*.5-q*(s*b-dy*(a*dx+c*dz)/s)/D,inv]
 }
}

function geometry(d){
 const hash=createHash('sha256'),triangles=[]
 for(const [first,last] of [[0,d.end],[d.a,d.b]]){
   for(const s of [start,color])hash.update(pack.subarray(s+36*(d.first+first),s+36*(d.first+last)))
   for(let t=first;t<last;t++){
     const off=(d.first+t)*36
     const p=[0,12,24].map(j=>[0,4,8].map(k=>pack.readFloatLE(start+off+j+k)))
     const tag=pack.readFloatLE(color+off)
     const [a,b,c]=p
     const ny=Math.abs((b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]))
     // The hipped roof uses the original cyan swatch. The two solar
     // panel arrays have blue cells from scripts/loop-detail.mjs.
     const hip=tag===0&&pack.readFloatLE(color+off+4)===1&&pack.readFloatLE(color+off+8)===1
     const srgb=x=>Math.round((x<.0031308?12.92*x:1.055*x**(1/2.4)-.055)*255)
     const swatch=tag<0?-1:[0,4,8].reduce((c,j)=>256*c+srgb(pack.readFloatLE(color+off+j)),0)
     const panel=swatch===0x263244||swatch===0x303b49
     const kind=t>=d.a?3:panel?4:hip?1:tag===-1?(ny>.0001?1:2):5
     triangles.push({p,kind})
   }
 }
 assert.equal(hash.digest('hex'),d.sha)
 assert.equal(triangles.length,d.faces)
 return triangles
}
// One ray per 2x2 square. The roof and wall atlas share slot -1. Separate
// by pitch. Windows, trim, chimneys and secondary faces also take part in
// depth testing so an occluded room wall does not count as visible siding.
function visible(tris,eye){
 const project=projector(eye)
 const w=W/2,h=H/2,n=w*h
 const closest=new Float64Array(n),slot=new Uint8Array(n)
 for(const {p,kind} of tris){
   const [[x,y,z],[X,Y,Z],[u,v,q]]=p.map(project)
   const a=X-x,b=Y-y,c=u-x,d=v-y,det=a*d-b*c
   if(Math.abs(det)<1e-7)continue
   const i0=Math.max(0,Math.floor(Math.min(x,X,u)/2)),i1=Math.min(w-1,Math.ceil(Math.max(x,X,u)/2))
   const j0=Math.max(0,Math.floor(Math.min(y,Y,v)/2)),j1=Math.min(h-1,Math.ceil(Math.max(y,Y,v)/2))
   for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
     const dx=i*2+.5-x,dy=j*2+.5-y
     const r=(dx*d-dy*c)/det,s=(dy*a-dx*b)/det
     if(r<0||s<0||r+s>1)continue
     const k=j*w+i,inv=z+r*(Z-z)+s*(q-z)
     if(inv>closest[k]){slot[k]=kind;closest[k]=inv}
   }
 }
 const samples=[[],[],[],[],[],[]]
 for(let k=w;k<n-w;k++){
   const tag=slot[k]
   if(!tag)continue
   const p=8*((k/w|0)*W+k%w)
   samples[0].push(p)
   if(slot[k-1]===tag&&slot[k+1]===tag&&slot[k-w]===tag&&slot[k+w]===tag)samples[tag].push(p)
 }
 return samples.map(a=>Uint32Array.from(a))
}
function changes(A,B,region){
 let sum=0,p15=0
 for(const i of region){
   const d=Math.max(Math.abs(A[i]-B[i]),Math.abs(A[i+1]-B[i+1]),Math.abs(A[i+2]-B[i+2]))
   sum+=d
   p15+=d>15
 }
 return {n:region.length,mean:sum/region.length,p15:p15/region.length}
}

const labels=['shell','roof','siding','deck','solar']
const report=[],bad=[]
const r=x=>+x.toFixed(5)
for(const d of houses){
 const tris=geometry(d)
 for(const view of ['front','deck',...(stair&&d.packet===8?['landing','stair']:[])]){
   const side=['landing','stair'].includes(view)?'stair':view
   const id='gables-'+d.packet+'-'+view+'-',nearFirst=side==='front'
   const start=id+(nearFirst?'in':'out')
   assert.deepEqual(fov[start],fov[id+'return'])
   const a=await frame(side,id+'in'),b=await frame(side,id+'out')
   const i=control?a:await frame(side,id+'in',prefix),o=control?b:await frame(side,id+'out',prefix)
   const back=await frame(side,id+'return',prefix=== '--control'?base:prefix)
   const masks=visible(tris,fov[id+'in'])
   for(const k of side==='front'?[0,1,2,...(d.packet===3?[4]:[])]:side==='deck'?[0,1,3,...([3,7].includes(d.packet)?[4]:[])]:view==='landing'?[0,3]:[0]){
     const region=masks[k]
     const old=changes(a,b,region),now=changes(i,o,region)
     const inNear=changes(a,i,region),farNear=changes(a,o,region)
     const ret=changes(nearFirst?i:o,back,region)
     const result={id:d.packet,view,part:labels[k],n:old.n,
        old:r(old.mean),old15:r(old.p15),mean:r(now.mean),p15:r(now.p15),
        near:r(inNear.mean),near15:r(inNear.p15),restored:r(farNear.mean),far15:r(farNear.p15),rep:r(ret.mean),rep15:r(ret.p15)}
     report.push(result)
     const check=(ok,why)=>{if(!ok)bad.push({why,...result})}
     check(old.n>=[65000,25000,7000,2000,2000][k],'insufficient projected coverage')
     check(ret.mean<4&&ret.p15<.04,'camera failed to return')
     // An additional extreme side angle sees mostly forest. Its return
     // still matters but the clear landing angle supplies the stair test.
     if(view==='stair')continue
     check(old.mean>8&&old.p15>.18,'historical swap not reproduced')
     if(!control){
       check(inNear.mean<4&&inNear.p15<.04,'near side changed since Bend')
       check(now.mean<5&&now.p15<.06&&now.p15<old.p15/3,'795 m transition')
       check(farNear.mean<5&&farNear.p15<.06,'far differs from original near')
     }
   }
 }
}
console.table(report)
for(const part of labels){
 const p=report.filter(row=>row.part===part&&row.view!=='stair')
 const range=k=>[Math.min(...p.map(row=>row[k])),Math.max(...p.map(row=>row[k]))]
 console.log(part,p.length,'baseline p15 range',range('old15'),'current p15 range',range('p15'),'worst return',range('rep15')[1])
}
assert.deepEqual(bad,[])
console.log(control?'Bend proxy swaps reproduced for seven houses.':'Gables signed views match seven original near shells and hold across 795 m.')

