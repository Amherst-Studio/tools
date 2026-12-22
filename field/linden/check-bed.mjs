// Read-only screen checks from the project root. Keep the earlier signed 4591 checks whole.
// Use separate masks for the original fixed-height bed and the terrain-following bed.
import {readFileSync as read} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {createCanvas,loadImage} from '@napi-rs/canvas'
const sha=b=>createHash('sha256').update(b).digest('hex')
const old='output/hawthorn-release',target=process.argv[2]||'output/linden-release'
const control=target==='--control'
const base=control?old:target,app=control?'Hawthorn':process.argv[3]||'Linden'
assert(['Hawthorn','Linden','LindenBrook','LindenBrookside'].includes(app))
const signed='.source-versions/hawthorn-native-01'
const resources=signed+'/Unity/Assets/Resources/'
const raw=read(resources+'Cherry.bytes')
assert.equal(sha(raw),'9110369b74845f2a75c427f77a11b433cf2b12895f2bb8f2544f679a93cb5b9b')
const guard='scripts/field/hawthorn/check-homes.mjs'
assert.equal(sha(read(guard)),'b882591cc326c0697f41b20e26f5ee72bb53c10ad66205ac235d120223664b3a')
const errors=[]
try{
 execFileSync(process.execPath,[guard,'--before','output/hawthorn-before-homes','--after',base+'-homes','--app',app,'--packet',resources+'Cherry.bytes','--fronts',resources+'BendFronts.bytes'],{stdio:'inherit'})
}catch{errors.push('Original Hawthorn check-homes failed')}
const dir=process.cwd()
assert(!process.env.AMHERST_GRADE_INPUT)
process.chdir(signed)
const {height}=await import(pathToFileURL(resolve('scripts/graded-height.mjs')))
const {horizon}=await import(pathToFileURL(resolve('scripts/field/stroll/stone.mjs')))
height(674,-1075)
process.chdir(dir)
const cameras={}
const f=read('scripts/field/hawthorn/homes.csv')
assert.equal(sha(f),'a79522e35913745d9963608a5a667af5bc8572bdbf3630a75edeb08a3a336a0d')
for(const row of f.toString().trim().split('\n')){
 const [name,...cols]=row.split(',')
 cameras[name]=cols.map(Number).map(Math.fround)
}
// Only the 4591 entrance bed, no mailbox or garage. Positions from the frozen
// previous asset; never classify a pixel using its intensity in the candidate.
const spans=[[205707,207165],[287253,287769],[312955,313973]]
const pieces=spans.map(([start,end])=>{
  const faces=[]
  for(let k=start;k<end;k++){
    const xyz=[0,12,24].map(t=>[0,4,8].map(v=>raw.readFloatLE(76+36*k+t+v)))
    for(const [x,y,z] of xyz)assert(Math.floor(x/72)===10&&Math.floor(z/72)===-16)
    faces.push({xyz})
  }
  return {source:start,faces}
})
assert.equal(pieces.flatMap(g=>g.faces).length,2992)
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
function projector([x,z,X,Z,eye,fov,t],drape){
 const y=height(x,z)+eye,dx=X-x,dy=height(X,Z)+t-y,dz=Z-z
 const s=Math.hypot(dx,dz),len=Math.hypot(s,dy),F=540/Math.tan(fov*Math.PI/360)
 assert.equal(Math.floor(x/144),2);assert.equal(Math.floor(z/144),-3)
 return ([a,b,c])=>{
   if(drape)b+=horizon(a,c,6,12)-height(a,c)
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

const id='gables-8-front-'
const eyes=['in','out','return'].map(k=>cameras[id+k])
assert.deepEqual(eyes[0],eyes[2])
eyes.forEach(([x,z],j)=>assert(Math.abs(Math.hypot(x-674,z+1075)-(j===1?795.1:794.9))<.0002))
function mask(rows,drape) {
 const dest=new Set()
 for(const eye of eyes.slice(0,2))for(const g of rows)pixels(projector(eye,drape),g.faces,dest)
 return dest
}
function box(x,y,W,H){
 const s=new Set()
 for(let j=0;j<H;j++)for(let i=0;i<W;i++)s.add((y+j)*w+x+i)
 return s
}
function delta(a,b,m){
 let changed=0,total=0
 for(const k of m){const d=diff(a,b,k);changed+=d>15;total+=d}
 return {changed,p15:changed/m.size,mean:total/m.size}
}
const format=n=>+n.toFixed(4)
const load=async(prefix,app)=>Promise.all(['in','out','return'].map(k=>image(id+k,'homes',prefix,app)))
const original=await load(old,'Hawthorn')
const present=control?original:await load(target,app)
// Historical noise is part of the fixture. Require the original over-threshold
// repeat counts exactly, then apply the unmodified 8% return gate to Linden.
const expected=new Map([[205707,[3041,1991,1992,187]],[287253,[1150,834,849,148]],[312955,[2014,1577,1604,194]],['total',[6140,4338,4381,516]]])
const table=[],noisy=[]
for(const group of [...pieces.map(g=>[g]),pieces]){
 const label=group===pieces?'total':group[0].source
 const prior=mask(group,false),ground=mask(group,true)
 const loss=distance(original[0],prior,original[1],prior)
 const visible=control?prior:ground
 const dist=present.map(v=>distance(original[0],prior,v,visible))
 for(const [revision,screens,M]of [['Hawthorn',original,prior],...(control?[]:[[app,present,ground]])]){
   const [a,b,r]=screens,forward=delta(a,b,M),reverse=delta(b,r,M),repeat=delta(a,r,M)
   const ad=[a,b,r].map(v=>distance(original[0],prior,v,M))
   const row={revision,part:label,pixels:M.size,changed:forward.changed,back:reverse.changed,repeat:repeat.changed,
      mean:format(forward.mean),meanBack:format(reverse.mean),p15:format(forward.p15),p15Back:format(reverse.p15),rep15:format(repeat.p15),
      loss:format(loss),inRGB:format(ad[0]),outRGB:format(ad[1]),backRGB:format(ad[2])}
   table.push(row)
   if(M.size<200)errors.push([revision,label,'insufficient mask'])
   if(repeat.p15>.08)noisy.push([revision,label,repeat.changed,M.size])
   if(revision==='Hawthorn'){
      assert.deepEqual([M.size,forward.changed,reverse.changed,repeat.changed],expected.get(label),'changed Hawthorn control')
      if(!(loss>=5&&forward.p15>=.25&&forward.mean>=12&&ad[0]<1e-8&&ad[1]>=loss*.99))errors.push([revision,label,'original loss absent'])
   }else{
      if(repeat.p15>.08)errors.push([revision,label,'return noise'])
      if(!dist.every(v=>v<loss*.6))errors.push([revision,label,'bed appearance'])
      if(forward.p15>.08||reverse.p15>.08||forward.mean>5||reverse.mean>5)errors.push([revision,label,'distance switch'])
   }
 }
}
console.table(table)
console.log('Above 8% same-eye repeat limit, expected only in the Hawthorn control:',noisy)
for(const [revision,frames] of [['Hawthorn',original],...(control?[]:[[app,present]])]){
 const region=box(1155,838,240,110)
 console.log(revision,'fixed 240 × 110 region (context, includes turf and shadows) >15 RGB pixels in→out, out→return, in→return:', [[0,1],[1,2],[0,2]].map(([a,b])=>delta(frames[a],frames[b],region).changed))
}
assert.deepEqual(errors,[])
console.log(control?'Reproduced Hawthorn bed disappearance.':'4591 entrance bed preserved at the 795 m switch and return.')

