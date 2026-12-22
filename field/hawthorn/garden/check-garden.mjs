// Native close/far comparison. Read only. All samples are projected from
// signed Gables geometry, before reading either side of any camera pair.
import {readFileSync as read} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {gardens,signed,resources,sha} from './garden.mjs'
const [prefix='--control',app='Gables',mode='original']=process.argv.slice(2)
const control=prefix==='--control'
assert(control?mode==='original'&&app==='Gables':app!=='Gables'&&/^[\w -]+$/.test(app))
assert(mode==='original'||mode==='ground')
const base=control?'output/gables-release':prefix
const dir=process.cwd()
assert(!process.env.AMHERST_GRADE_INPUT)
process.chdir(signed)
const {height}=await import(pathToFileURL(resolve('scripts/graded-height.mjs')))
const {horizon}=await import(pathToFileURL(resolve('scripts/field/stroll/stone.mjs')))
height(674,-1075)
process.chdir(dir)
const pieces=gardens(resources)
const cameras={}
for(const [side,key]of [['front','c4c328322d86c4145911bb91f62689119bc8a031559cb98cbee7b6a1558d5acb'],['deck','84ad6fe5d0848b1074ebb52d62be70c84a894152a76960d26c6cbacc1965811c']]){
 const f=read('scripts/field/gables/'+side+'.csv')
 assert.equal(sha(f),key)
 for(const row of f.toString().trim().split('\n')){
   const [name,...cols]=row.split(',')
   cameras[name]=cols.map(Number).map(Math.fround)
 }
}
const w=1920,h=1080,ctx=createCanvas(w,h).getContext('2d')
async function image(id,side,where=base,player=app){
 const d=where+'-'+side
 const log=read(d+'/game.log','utf8')
 assert(log.includes('/Amherst '+player+'.app/Contents/Resources/Data/Managed'))
 assert(/^AMHERST device .* Metal 1920x1080 offscreen=True/m.test(read(d+'/run.txt','utf8')))
 assert(!/Shader error:|^ERROR: Shader|Exception:|AMHERST failed|Unhandled Exception|AMHERST FilteredPaint fallback/m.test(log))
 const png=await loadImage(read(d+'/'+id+'.png'))
 assert.equal(png.width,w)
 assert.equal(png.height,h)
 ctx.drawImage(png,0,0)
 return ctx.getImageData(0,0,w,h).data
}
function projector([x,z,X,Z,eye,fov,t],drape=mode==='ground'){
 const y=height(x,z)+eye,dx=X-x,dy=height(X,Z)+t-y,dz=Z-z
 const s=Math.hypot(dx,dz),len=Math.hypot(s,dy),F=540/Math.tan(fov*Math.PI/360)
 const axis=(v,u)=>{const q=Math.abs(v-Math.floor(u/144)*144-72);return q<504?6:q<1296?12:36}
 return ([a,b,c])=>{
   if(drape)b+=horizon(a,c,axis(a,x),axis(c,z))-height(a,c)
   a-=x;b-=y;c-=z
   const k=F*len/(a*dx+b*dy+c*dz)
   return [960+k*(-a*dz+c*dx)/s,540-k*(s*b-dy*(a*dx+c*dz)/s)/len]
 }
}
function pixels(p,faces,M){
 for(const {xyz} of faces){
   const [[X,Y],[a,b],[c,d]]=xyz.map(p)
   const det=(a-X)*(d-Y)-(b-Y)*(c-X)
   if(Math.abs(det)<1e-7)continue
   const i0=Math.floor(Math.min(X,a,c)),i1=Math.ceil(Math.max(X,a,c))
   const j0=Math.floor(Math.min(Y,b,d)),j1=Math.ceil(Math.max(Y,b,d))
   assert(i0>=0&&j0>=0&&i1<w&&j1<h)
   for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
     const u=i+.5-X,v=j+.5-Y
     const r=(u*(d-Y)-v*(c-X))/det,s=(v*(a-X)-u*(b-Y))/det
     if(r>=0&&s>=0&&r+s<=1)M.add(j*w+i)
   }
 }
}
function diff(a,b,i){
 const q=i*4
 return Math.max(Math.abs(a[q]-b[q]),Math.abs(a[q+1]-b[q+1]),Math.abs(a[q+2]-b[q+2]))
}
function distance(src,mask,dst,newMask){
  // Compare the per-channel empirical distributions. A fully missing
  // garden on BOTH sides of the cutoff must fail the positive check.
  let score=0
  for(let i=0;i<3;i++){
    const histogram=new Float64Array(256)
    for(let k of mask)histogram[src[k*4+i]]+=1/mask.size
    for(let k of newMask)histogram[dst[k*4+i]]-=1/newMask.size
    let running=0
    for(const mass of histogram){running+=mass;score+=Math.abs(running)}
  }
  return score/3
}
const report=[],errors=[]
for(const owner of [4,6,7]){
 const side=owner===7?'deck':'front',id='gables-'+owner+'-'+side+'-'
 const near=cameras[id+'in'],far=cameras[id+'out']
 const first=side==='deck'?far:near
 assert.deepEqual(first,cameras[id+'return'])
 const meshes=pieces.filter(k=>k.owner===owner)
 const A=await image(id+'in',side),B=await image(id+'out',side),R=await image(id+'return',side)
 const ref=control?A:await image(id+'in',side,'output/gables-release','Gables')
 const absent=control?B:await image(id+'out',side,'output/gables-release','Gables')
 for(const group of [...meshes.map(m=>[m]),meshes]){
   const union=group===meshes
   if(!union&&meshes.length===1)continue
   const M=new Set()
   for(const eye of [near,far])for(const g of group)pixels(projector(eye),g.faces,M)
   let changed=0,mean=0,repeat=0,largest=0,x=w,y=h,X=0,Y=0
   for(const k of M){
      const e=diff(A,B,k),r=diff(side==='deck'?B:A,R,k)
      changed+=e>15;mean+=e;repeat+=r>15;largest=Math.max(e,largest)
      const u=k%w,v=Math.floor(k/w)
      x=Math.min(x,u);y=Math.min(y,v);X=Math.max(X,u);Y=Math.max(Y,v)
   }
   const n=M.size
   const row={owner,source:union?'total':group[0].source,x,y,X,Y,n,changed,repeat,mean:+(mean/n).toFixed(3),p15:+(changed/n).toFixed(4)}
   const prior=new Set()
   for(const eye of [near,far])for(const g of group)pixels(projector(eye,false),g.faces,prior)
   const loss=distance(ref,prior,absent,prior)
   const distA=distance(ref,prior,A,M),distB=distance(ref,prior,B,M)
   Object.assign(row,{loss:+loss.toFixed(3),appearance:+distA.toFixed(3),far:+distB.toFixed(3)})
   report.push(row)
   if(!control&&!(distA<loss*.6&&distB<loss*.6))errors.push(row)
   if(control&&!(loss>=5&&distA<1e-8&&distB>=loss*.99))errors.push(row)
   if(n<200||repeat/n>.08)errors.push(row)
   if(control?changed/n<.25||mean/n<12:changed/n>.08||mean/n>5)errors.push(row)
 }
}
console.table(report)
assert.deepEqual(errors,[])
console.log(control?'Recorded Gables loss reproduced.':'Garden interiors and returns held.')

