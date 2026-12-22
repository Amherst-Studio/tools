// Run from the project root. All measurements use unchanged 1920 × 1080
// frames from the Metal player. Pass --control to replay Porchlight.
import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {createHash} from 'node:crypto'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const source=process.argv[3]||'.'
const {height}=await import(pathToFileURL(resolve(source,'scripts/graded-height.mjs')))
const [arg]=process.argv.slice(2)
const first=arg==='--regression',prefix=first?'output/stroll-release':arg
assert(prefix,'Pass --control, --regression or a capture prefix')
const old=prefix==='--control', control='output/stroll-before',w=1920,h=1080
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const ctx=createCanvas(w,h).getContext('2d')
const csv={
 inlet:['scripts/field/stroll/inlet','14ea16c7a0d667549510c6696b9747e944f1da424716ec341d50b735dc3bde50'],
 seam:['seam','378c95703e7abed79850e224cc14016489b0f16a3bc5920c5b6504bcf450a6aa'],
 throat:['throat','1ba00caf0c710e89857eab628784c4dd741c4c8fc504be5f86f19760d7269ced'],
 road:['loopfront-views','28eceddc9ddb389b7cf4980f5b5d454c383327388cfc32f8e5666722ebe0827d'],
 paving:['scripts/field/porch/paving','4f78f4f1fca0c59d9ef7d35821b3173d220bc2e36763623fbf6fec54bb1b9b16'],
 detail:['scripts/field/east/detail','3603452c9bd527e7f2d405e27cf03c4e0304448e5cd29012f3dab34842fb0071']
}
const eyes={}
for(const [set,[file,digest]]of Object.entries(csv)){
 const bytes=read(file.includes('/')?resolve(source,file+'.csv'):resolve(source,'scripts/field/stroll',file+'.csv'))
 assert.equal(sha(bytes),digest)
 for(const s of bytes.toString().trim().split('\n')){
   const [name,...coords]=s.split(',')
   eyes[name]=coords.map(Number)
 }
}
eyes.rain=[679.1,-1040.3,670.3,-1016.3,1.73,57,1.55]
eyes.mist=[683.5,-1039.3,659,-1042.7,2.14,60,1.28]
const dir=(set,base=prefix)=>base==='output/bend-release'&&set==='road'?'output/bend-cherry-road':(base==='--control'?['paving','detail'].includes(set)?'output/porchlight-release':control:base)+'-'+set
const seen=new Set()
async function frame(set,id,base=prefix){
 const d=dir(set,base)
 if(!seen.has(d)){
    const run=read(d+'/run.txt','utf8'),log=read(d+'/game.log','utf8')
    assert(/^AMHERST device .* Metal 1920x1080 offscreen=True/m.test(run),d)
    const app=log.match(/^Mono path\[0\] = '.*\/([^/]+)\.app\/Contents\/Resources\/Data\/Managed'/m)?.[1]
    if(base==='--control')assert.equal(app,'Amherst Porchlight')
    else if(base==='output/stroll-release')assert.equal(app,'Amherst Stroll')
    else if(base==='output/bend-release')assert.equal(app,'Amherst Bend')
    else assert.equal(app,'Amherst Streetside')
    assert(!/Shader error:|^ERROR: Shader|Exception:|AMHERST failed|Unhandled Exception|AMHERST FilteredPaint fallback/m.test(log),d)
    if(set.startsWith('wet-'))assert(run.includes('AMHERST Stroll rain active wet=1.000'),d)
    if(set.startsWith('damp-'))assert(run.includes('AMHERST Stroll damp active wet=1.000 rain=0.000'),d)
    seen.add(d)
 }
 const png=await loadImage(read(d+'/'+id+'.png'))
 assert.deepEqual([png.width,png.height],[w,h],id)
 ctx.drawImage(png,0,0)
 const data=ctx.getImageData(0,0,w,h).data
 return {data,id,eye:eyes[id],project:projection(eyes[id])}
}
const median=v=>{v.sort((a,b)=>a-b);return .5*(v[v.length>>1]+v[(v.length-1)>>1])}
const round=x=>+x.toFixed(4)
function projection([x,z,X,Z,h,f,t]){
 const y=height(x,z)+h,dy=height(X,Z)+t-y,dx=X-x,dz=Z-z
 const D=Math.hypot(dx,dy,dz),s=Math.hypot(dx,dz),focus=540/Math.tan(f*Math.PI/360)
 return ([a,b,c])=>{
  a-=x;b-=y;c-=z
  const r=(a*dx+b*dy+c*dz)/D,d=focus/r
  return [960+d*(-a*dz+c*dx)/s,540-d*(s*b-dy*(a*dx+c*dz)/s)/D,r]
 }
}

function horizon(eye,x,z){
 const [dx,dz]=[x,z].map((v,i)=>{
   const d=Math.abs(v-144*Math.floor(eye[i]/144)-72)
   return d<504?6:d<1296?12:d<2304?36:72
 })
 const a=dx*Math.floor(x/dx),b=dz*Math.floor(z/dz),s=(x-a)/dx,t=(z-b)/dz
 const A=height(a,b),B=height(a+dx,b),C=height(a,b+dz),D=height(a+dx,b+dz)
 return (s+t<=1?A*(1-s-t)+B*s+C*t:D*(s+t-1)+C*(1-s)+B*(1-t))-.54
}
function projectPixel(f,x,z,lift,far){
 if(far==='auto')far=Math.max(Math.abs(Math.floor(x/144)-Math.floor(f.eye[0]/144)),Math.abs(Math.floor(z/144)-Math.floor(f.eye[1]/144)))>3
 const y=far?horizon(f.eye,x,z):height(x,z)
 return f.project([x,y+lift,z])
}
function rgb(f,[u,v]){
 const i=4*(Math.floor(v)*w+Math.floor(u))
 if(u<0||v<0||u>=w||v>=h)return [NaN,NaN,NaN]
 return [f.data[i],f.data[i+1],f.data[i+2]]
}
function luma(c){return .213*c[0]+.715*c[1]+.072*c[2]}
const mix=(a,b,t)=>a.map((x,i)=>x*(1-t)+b[i]*t)
// Read the measured top pairs from the frozen Cherry packet. Positive
// direction points to the pavement, fixed by the front UV of the stone.
function stones(){
 const raw=read(resolve(source,'Unity/Assets/Resources/Cherry.bytes'))
 assert.equal(sha(raw),'e0f6da1d27eced124e85efc3f2827f65508f439e0a35423ea21cba1475643796')
 const n=(raw.length-76)/72,out=[]
 for(let i=0;i<n;i++){
   const o=76+i*36,p=o+n*36
   if(raw.readFloatLE(p)!==-14)continue
   const v=k=>((raw.readFloatLE(p+k+8)*4)%1-.008)/.984
   if(![0,12,24].every(k=>Math.abs(v(k)-.52)<1e-5||Math.abs(v(k)-.878)<1e-5))continue
   const a=[],b=[]
   for(let k=0;k<72;k+=12){
     const q=[raw.readFloatLE(o+k),raw.readFloatLE(o+k+8),raw.readFloatLE(o+k+4)]
     q[2]-=height(q[0],q[1])
     const side=v(k)>.7?b:a
     if(!side.some(t=>t[0]===q[0]&&t[1]===q[1]))side.push(q)
   }
   assert.equal(a.length,2);assert.equal(b.length,2)
   const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
   if(dist(a[0],b[1])<dist(a[0],b[0]))b.reverse()
   out.push({a,b})
   i++
 }
 assert.equal(out.length,383)
 return out
}
const top=stones()
function sampleStone(f,far){
 const out=[]
 for(const {a,b}of top){
   const len=Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1]),n=Math.ceil(len/.135)
   for(let i=0;i<n;i++){
     const t=(i+.5)/n,p=mix(a[0],a[1],t),q=mix(b[0],b[1],t)
     const [x,z,r]=mix(p,q,.5),m=Math.hypot(p[0]-q[0],p[1]-q[1])
     const dx=(p[0]-q[0])/m,dz=(p[1]-q[1])/m
     const pos=(d,lift)=>projectPixel(f,x+d*dx,z+d*dz,lift,far)
     const value=(d,lift)=>luma(rgb(f,pos(d,lift)))
     const [u,v,depth]=pos(0,r)
     if(depth<2||(f.eye[5]>30&&depth>25))continue
     if(u<30||u>w-30||v<32||v>h-32)continue
     const cap=median([value(-.055,r),value(0,r),value(.055,r)])
     const road=median([.79,.99,1.19].map(d=>value(d,.01)))
     const outboard=median([-.37,-.45,-.53].map(d=>value(d,0)))
     const channel=median([.24,.31,.38].map(d=>value(d,.024)))
     out.push({u,v,x,z,dx,dz,cap,road,outboard,channel})
   }
 }
 return out
}
const plans=JSON.parse(read('src/lane-fronts.json')).walks
function line(id,axis,q){
 const pts=plans.find(([key])=>id===key)[1],out=[]
 for(let i=1;i<pts.length;i++){
    const a=pts[i-1],b=pts[i]
    if((a[axis]>q)===(b[axis]>q))continue
    out.push(mix(a,b,(q-a[axis])/(b[axis]-a[axis])))
 }
 assert.equal(out.length,2)
 out.sort((a,b)=>a[1-axis]-b[1-axis])
 return out
}
function walk(f,id,axis,lo,hi){
 const out=[]
 for(let i=0;i<96;i++){
   const [a,b]=line(id,axis,lo+(i+.5)/96*(hi-lo))
   const [x,z]=mix(a,b,.5),cx=Math.floor(x/144),cz=Math.floor(z/144)
   const dist=Math.max(Math.abs(cx-Math.floor(f.eye[0]/144)),Math.abs(cz-Math.floor(f.eye[1]/144)))
   const far=dist>3
   const sample=t=>{
      const [u,v]=mix(a,b,t)
      return projectPixel(f,u,v,t>0&&t<1?.031:0,far)
   }
   const p=sample(.5),q=rgb(f,p)
   if(!Number.isFinite(q[0]))continue
   const halo=[-.255,1.255].map(t=>rgb(f,sample(t)))
   out.push({p,q,halo,far,x,z})
 }
 return out
}
const strips=[],curbs=[],pairs=[],local=[],issues=[]
const gate=(ok,id,...values)=>{if(!ok)issues.push([id,...values])}
function curve(f,pair,far,weather=''){
  const wet=weather!==''
  const data=sampleStone(f,far)
  const by=pair==='detail'?{
    island:t=>t.dx>0&&t.x>705.6&&t.x<711.75,
    outside:t=>t.dx<0&&t.x>709&&t.x<718.5
  }:pair==='throat'?{
    tip:t=>t.dx>0&&t.x<643&&t.z< -1071&&t.z> -1091,
    island:t=>t.dx<0&&t.x>649&&t.x<664&&t.z> -1099,
    apron:t=>t.dx>0&&t.x>=649&&t.x<=655&&t.z< -1093
  }:{
    island:t=>t.dx>0&&t.z< -1052&&t.z> -1081,
    outside:t=>t.dx<0&&t.z< -1052&&t.z> -1081
  }
  for(const [side,fn]of Object.entries(by)){
   const q=data.filter(fn)
   const n=q.length,road=median(q.map(t=>t.cap-t.road)),lip=median(q.map(t=>t.cap-t.channel))
   const good=q.filter(t=>t.cap-t.road>(wet?3:18)&&t.cap-t.channel>(wet?3:16)).length/n
   // The x=720 clip has an exposed end when tile 5 is near and
   // tile 4 far. A ray to the far gutter can hit the upper cap first.
   // Keep the original uncorrected statistic, and check every cap
   // against the asphalt. Also require the gutter where exposed.
   const split=far==='auto'&&Math.floor(f.eye[0]/144)===8
   const behind=split?q.filter(t=>{
     // A line to a gutter 310 mm toward the road passes through
     // x=720. Test actual split-plane height rather than image width.
     const x=t.x+t.dx*.31,z=t.z+t.dz*.31
     if(t.x<720||x>=720)return false
     const [ex,ez,,,ey]=f.eye,d=(720-x)/(ex-x)
     const y=horizon(f.eye,x,z)+.024
     return y+d*(height(ex,ez)+ey-y)<=height(720,z+d*(ez-z))+.104
   }):[]
   const score=q.filter(t=>t.cap-t.road>18&&(t.cap-t.channel>16||behind.includes(t))).length/n
   const row={id:weather+f.id,side,n,road:round(road),lip:round(lip),good:round(good),score:round(split?score:good),hidden:behind.length}
   curbs.push(row)
   assert(n>=50,JSON.stringify(row))
   if(weather==='wet-'){
     // Keep the visibility alarm. At the heavy-rain fog distance, the
     // absolute levels cannot establish that the stone is visible.
     if(!(road>2&&lip>3&&good>.48))console.warn('Wet fog visibility unresolved',row.id,side)
   }else if(first&&f.id==='stroll-five-out'&&side==='outside'){
     gate(good<.86,'Expected covered edge in the first Stroll pass',row)
   }else if(split){
     gate(road>25&&lip>29&&score>.86,'Curb surface lost at split',row)
   }else if(old&&((pair!=='seam'&&f.id.endsWith('out'))||f.id==='east-loop-out-north')){
      gate(lip<24&&good<.7,'Control should lose curb',row)
   }else{
      gate(road>(wet?2:25)&&lip>(wet?3:29)&&good>(wet?.48:.86),'Curb contrast lost',row)
   }
  }
  if(pair==='seam'){
    // Drive 1083 reaches the curb at z -1074.45 through -1078.97.
    // Check this lowered sill separately. The wider eastern run alone
    // would obscure a missing 4 m apron in an otherwise sound street.
    const q=data.filter(t=>t.dx<0&&t.z<=-1074.45&&t.z>=-1078.97)
    const contrast=median(q.map(t=>t.cap-t.road))
    const good=q.filter(t=>t.cap-t.road>18).length/q.length
    const row={id:f.id,side:'1083 lip',n:q.length,road:round(contrast),good:round(good)}
    curbs.push(row)
    if(first&&f.id==='stroll-five-out')gate(q.length>=30&&contrast<0&&good<.1,'Initial Stroll must expose the covered lip',row)
    else gate(q.length>=30&&contrast>30&&good>.90,'Drive 1083 covered the lowered curb',row)
  }
}
function strip(f,label,id,axis,lo,hi,kind='live'){
 const q=walk(f,id,axis,lo,hi),tones=q.map(t=>t.q),edges=q.flatMap(t=>t.halo).filter(p=>Number.isFinite(p[0]))
 const mid=a=>[0,1,2].map(i=>median(a.map(t=>t[i]))).join()
 const good=tones.filter(([r,g,b])=>b>=r&&r<125).length/q.length
 const halo=edges.filter(([r,g,b])=>r>145&&g>143&&r>b+8).length/edges.length
 const row={id:f.id,label,n:q.length,core:mid(tones),outer:mid(edges),good:round(good),spill:round(halo)}
 strips.push(row)
 assert(q.length>=(id===2431?18:85),JSON.stringify(row))
 if(kind==='atlas')return // radius 10 has no geometry, report the atlas only
 if(old){
    if(kind==='missing')gate(good<.07,'Expected original walk loss',row)
    if(kind==='live')gate(good>.9,'Control missing live walk',row)
 }else{
    gate(good>.91,'Walk core missing or recolored',row)
    if(q.length>50&&q.every(p=>p.far))gate(halo<.18,'Pale shoulder',row)
 }
}
function compare(A,B,target,box){
 const [x1,y1,x2,y2]=box,n=(x2-x1)*(y2-y1)
 const hist=Array.from({length:6},()=>new Uint32Array(256))
 let sum=0,changed=0
 for(let y=y1;y<y2;y++)for(let x=x1;x<x2;x++){
   const p=4*(y*w+x)
   let d=0
   for(let k=0;k<3;k++){
      const a=A.data[p+k],b=B.data[p+k]
      hist[k][a]++;hist[k+3][b]++;d=Math.max(d,Math.abs(a-b))
   }
   sum+=d;changed+=d>15
 }
 function kth(a,k){
   for(let i=0;i<256;i++){k-=a[i];if(k<0)return i}
 }
 const med=hist.map(a=>(kth(a,n>>1)+kth(a,(n-1)>>1))*.5)
 const row={target,n,first:med.slice(0,3).join(),second:med.slice(3).join(),mean:round(sum/n),p15:round(changed/n)}
 pairs.push(row)
 return {...row,cool:med[2]>=med[0]&&med[5]>=med[3]}
}
const full=[0,0,w,h]
function replay(A,B,tag=''){
 const wet=tag==='wet-'
 const row=compare(A,B,'return '+tag+A.id,full)
 gate(row.mean<(wet?10:5)&&row.p15<(wet?.1:.04),'Reversal not restored',row)
}
for(const tag of old?['']:first?['','wet-']:['','wet-','damp-']){
 for(const angle of ['north','east']){
   const grab=v=>frame(tag+'paving','lane-paving-'+v+'-'+angle)
   const A=await grab('in'),B=await grab('out'),R=await grab('return')
   const regions=angle==='north'?[[2431,310,861,434,889],[2434,874,900,956,914]]:[[2431,1260,997,1299,1053]]
   for(const [label,...box]of regions){
     // The old 2434 rectangle crosses the surveyed near edge at y=901
     // and includes a mailbox at 907,914. Keep the alarm intact. Also
     // inspect the same 82×14 region centered on asphalt in both grids.
     if(label===2434)compare(A,B,tag+'north 2434 old edge',box)
     const d=compare(A,B,tag+angle+' '+label,label===2434?[874,880,956,894]:box)
     if(old)gate(d.p15===1&&d.mean>60&&!d.cool,'Expected Porchlight failure',d)
     else gate(d.mean<=15&&d.p15<=.25&&d.cool,'Town walk changed',d)
   }
   if(angle==='north'){
     const d=compare(A,B,tag+'drive 1077',[672,820,721,853])
     gate(d.mean<=15&&d.p15<=.25&&d.cool,'Private apron changed',d)
   }
   if(!tag)for(const f of [A,B]){
     const kind=f===A?'live':'missing'
     strip(f,'2431',2431,0,681,691.5,kind)
     strip(f,'2434',2434,0,659,674.5,kind)
   }
   replay(angle==='north'?A:B,R,tag)
 }
 const i=await frame(tag+'detail','east-loop-in-north')
 const o=await frame(tag+'detail','east-loop-out-north')
 compare(i,o,tag+'curb alarm only',[886,956,894,960])
 curve(i,'detail',!old,tag)
 curve(o,'detail',true,tag)
 if(tag==='wet-'){
    // Check stability under real rain and fog. The separate damp-
    // sequence must prove legibility of the wet materials in clear air.
    const d=compare(i,o,'fog projected curve',[700,900,941,1018])
    gate(d.mean<4&&d.p15<.05,'Wet curb region jumped in fog',d)
 }
}
for(const who of ['four','five','west']){
 const grab=v=>frame('seam','stroll-'+who+'-'+v)
 const A=await grab('in'),B=await grab('out'),R=await grab('return')
 replay(who==='west'?B:A,R)
 for(const f of [A,B]){
   if(who==='west'){
      // x=-719.9 is inside FarCells. Its view straddles x648 where
      // the horizon grid changes from 12 to 36 m. x=-720.1 is outside.
      strip(f,'2434 x<648',2434,0,644.5,647.9,f===B?'atlas':'missing')
      strip(f,'2434 x>648',2434,0,648.1,653,f===B?'atlas':'missing')
   }else{
      const first=who==='four'&&f===A,last=who==='five'&&f===B
      curve(f,'seam',old?false:'auto')
      strip(f,'2433 tile 4',2433,1,-1059,-1053.5,first?'live':'missing')
      strip(f,'2433 joint',2433,1,-1066.5,-1059,first?'live':last?'missing':'mixed')
      strip(f,'2433 tile 5',2433,1,-1073,-1066.5,last?'missing':'live')
   }
 }
}
{
 const grab=v=>frame('throat','stroll-throat-'+v)
 const i=await grab('in'),o=await grab('out'),r=await grab('return')
 curve(i,'throat',!old);curve(o,'throat',true);curve(r,'throat',!old)
 replay(i,r)
}
for(const kind of ['hood','eye']){
 // Forest blocks the target street from these ground-level observation
 // points. Measure the natural FOV image but do not infer street visibility.
 const grab=v=>frame('throat','stroll-'+kind+'-'+v)
 compare(await grab('in'),await grab('out'),'foreground only '+kind,full)
}
// Thin-surface comparisons across local street shots include fog and rain.
// Keep near curb and asphalt separate from intentionally changing lawn.
const localIds=['stroll-home','stroll-walker','stroll-apron','stroll-owner','stroll-turn','stroll-arm','mist','rain']
for(const id of localIds){
 const f=await frame('road',id)
 const q=sampleStone(f,false).filter(t=>Number.isFinite(t.road+t.channel+t.cap))
 const road=median(q.map(t=>t.cap-t.road)),lip=median(q.map(t=>t.cap-t.channel))
 const row={id,n:q.length,road:round(road),lip:round(lip)}
 if(!old){
   const ref=await frame('road',id,'--control')
   const t=sampleStone(ref,false).filter(t=>Number.isFinite(t.road+t.channel+t.cap))
   assert.equal(q.length,t.length)
   for(const k of ['road','cap','channel']){
     const change=median(t.map((r,i)=>Math.abs(r[k]-q[i][k])))
     row[k+'Delta']=round(change)
     gate(change<6,'Changed local '+k,id,change)
   }
   const sky=compare(ref,f,id+' upper frame',[0,0,w,295])
   gate(sky.mean<5&&sky.p15<.035,'Background changed',sky)
 }
 gate(q.length>50&&road>(id==='rain'?6:30)&&lip>(id==='rain'?10:30),'Near curb contrast lost',row)
 local.push(row)
}
// Each casting has thirteen longitudinal bars. Project their surface
// centres and the twelve gaps. Measuring the alternating light and dark
// pattern rejects an otherwise plausible shadow or light stone behind it.
function grille(f,far){
 const b=read(resolve(source,'Unity/Assets/Resources/Cherry.bytes'))
 const base=f.id.includes('north')?204386:218866
 const at=k=>[0,4,8].map(d=>b.readFloatLE(76+base*36+k*12+d))
 const bars=Array.from({length:13},(_,i)=>{
   const j=(28+4*i)*3
   const a=at(j),d=at(j+1),e=at(j+2),b=at(j+4)
   assert(Math.abs(Math.hypot(a[0]-d[0],a[2]-d[2])-.41)<.001)
   return [mix(a,b,.5),mix(d,e,.5)]
 })
 const samples=[.105,.16,.35,.425,.51,.59,.65,.84,.9]
 const contrasts=[]
 for(let i=0;i<12;i++){
    const score=(pt,lift)=>luma(rgb(f,projectPixel(f,pt[0],pt[2],lift,far)))
    const delta=samples.map(t=>{
      const a=mix(...bars[i],t),c=mix(...bars[i+1],t)
      return (score(a,.036)+score(c,.036))*.5-score(mix(a,c,.5),.028)
    })
    contrasts.push(median(delta))
 }
 return {contrast:round(median(contrasts)),count:contrasts.filter(k=>k>7).length}
}
const inletRows=[]
if(!old){
 for(const side of ['north','east']){
   const grab=v=>frame('inlet','inlet-'+side+'-'+v)
   const i=await grab('in'),o=await grab('out'),r=await grab('return'),driver=await grab('driver')
   replay(i,r)
   for(const f of [i,o,r]){
     const near=grille(f,false),far=grille(f,true)
     const expected=f===o&&!first?far:near
     const other=expected===far?near:far
     const row={id:f.id,near:near.contrast,nearSlots:near.count,far:far.contrast,farSlots:far.count}
     inletRows.push(row)
     gate(expected.count>=11&&expected.contrast>16&&other.count<7&&other.contrast<10,'Inlet misplaced or doubled',row)
   }
   if(!first){
      const d=compare(await frame('inlet',driver.id,'output/stroll-release'),driver,side+' driver grate',[915,641,1001,664])
      gate(d.mean<8&&d.p15<.1,'Driver grate changed',d)
   }
 }
 console.table(inletRows)
}
console.table(pairs)
console.table(strips)
console.table(curbs)
console.table(local)
assert.deepEqual(issues,[])
console.log(old?'Porchlight negative control reproduced.':first?'Initial Stroll 1083 and both floating inlet failures reproduced.':'Stroll curb and walk checks passed. Actual rain includes a fog continuity test, not a distant legibility claim.')
