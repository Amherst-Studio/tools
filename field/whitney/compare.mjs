// From project root. Uses the native Strong control captures unchanged.
// node scripts/field/whitney/compare.mjs --inspect --baseline [--extra]
// node scripts/field/whitney/compare.mjs --inspect output/NEW_VIEWS [output/NEW_EXTRA]
// A fresh directory in place of --inspect also exports vertically stacked evidence.
import assert from 'node:assert/strict'
import {readFileSync as read,writeFileSync as write,existsSync,mkdirSync} from 'node:fs'
import {join,basename} from 'node:path'
import {createHash} from 'node:crypto'
import {createCanvas,loadImage} from '@napi-rs/canvas'

const [dest,folder,extra,...rest]=process.argv.slice(2)
const inspect=dest==='--inspect',baseline=folder==='--baseline'
assert(!rest.length&&dest&&folder&&(!baseline||inspect&&(!extra||extra==='--extra')),'Supply destination or --inspect, views folder and optional extra folder')
assert(inspect||!existsSync(dest),'Choose a fresh comparison directory')
const sha=buf=>createHash('sha256').update(buf).digest('hex')
const controls=JSON.parse(read(new URL('camera-controls.json',import.meta.url)))
const evidence=read('scripts/field/strong/town/harvard/harvard.json')
assert.equal(sha(evidence),controls.evidence,'Survey evidence changed. Check all plan projections.')
const W=1920,H=1080,ctx=createCanvas(W,H).getContext('2d')
const names={
 'harvard-eastbound':'Entering from the west',
 'harvard-westbound':'Entering from the east',
 'harvard-leave-east':'Leaving toward the east',
 'harvard-leave-west':'Leaving toward the west',
 'whitney-walk-south':'Western footpath facing south',
 'whitney-plan':'Junction markings from above'
}
// Percentages of the 1080p frame on unchanged background surfaces.
// The near-vertical view instead checks the paint directly in screen space.
const initialWindows={
 'harvard-eastbound':[2,29,19,49], 'harvard-westbound':[5,15,26,41],
 'whitney-northbound':[73,28,95,47], 'whitney-southbound':[3,30,20,48],
 'harvard-west-sign':[12,22,29,31], 'harvard-east-sign':[71,22,92,44],
 'whitney-walk-north':[70,23,95,43], 'whitney-walk-south':[2,21,21,44],
 'whitney-curve':[8,22,29,40], 'whitney-houses':[65,25,93,45],
 'whitney-oblique':[79,2,97,18],
 'whitney-north-lip':[2,1,26,11], 'whitney-south-lip':[1,2,22,10],
 'whitney-street-name':[3,19,23,44],
 'harvard-leave-east':[75,20,96,48], 'harvard-leave-west':[17,25,25,48]
}
// The survey revision replaces both houses east of the junction and
// adds utility spans. Keep the previous windows as change measurements.
// These stable windows were chosen on Strong before the new captures.
const anchors={...initialWindows,
 // Unchanged west-side houses, trees and south/east neighbours, clear
 // of the 10114 and 10089 outlines and old buildings 21387/88/98.
 'whitney-northbound':[3,27,20,48], 'whitney-southbound':[75,36,93,52],
 'harvard-west-sign':[75,38,96,51], 'whitney-walk-north':[66,31,84,45],
 'whitney-walk-south':[52,11,67,31],
 // Harvard's receding canopy and distant houses between the two lots.
 'whitney-houses':[39,19,55,51], 'harvard-leave-east':[38,19,51,49],
 // Keep poles 10267, 10265, 10266 and wiring outside these apertures.
 'harvard-eastbound':[5,35,22,53], 'harvard-westbound':[72,31,96,51],
 'whitney-street-name':[18,21,35,44], 'whitney-oblique':[79,5,97,21]
}
assert.deepEqual(Object.keys(anchors),Object.keys(initialWindows))
assert.equal(Object.keys(anchors).length,16)
function player(path){
 const run=read(join(path,'run.txt'),'utf8'),log=read(join(path,'game.log'),'utf8')
 const app=log.match(/^Mono path\[0\] = '(.+\.app)\/Contents\/Resources\/Data\/Managed'/m)?.[1]
 assert(app&&/AMHERST device .* Metal 1920x1080 offscreen=True/.test(run),'Missing native Metal 1080p record '+path)
 assert(!/AMHERST failed|Exception:|Shader error:|ERROR: Shader|AMHERST FilteredPaint fallback/i.test(log),'Player error '+path)
 return {path,name:basename(app,'.app')}
}
async function frame(path,id,expected){
 const file=join(path,id+'.png'),bytes=read(file),hash=sha(bytes)
 if(expected)assert.equal(hash,expected,'Changed original '+file)
 assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a')
 const img=await loadImage(bytes)
 assert.deepEqual([img.width,img.height],[W,H],file)
 ctx.clearRect(0,0,W,H);ctx.drawImage(img,0,0)
 return {file,hash,img,data:Buffer.from(ctx.getImageData(0,0,W,H).data)}
}
function registration(id,a,b,former=false){
 const box=(former?initialWindows:anchors)[id].map((p,k)=>Math.round(p*(k%2?10.8:19.2)))
 const [left,top,right,bottom]=box,candidates=[]
 for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){
   let total=0,count=0
   for(let y=top;y<bottom;y+=3)for(let x=left;x<right;x+=3){
     const i=4*(y*W+x),j=i+4*(dy*W+dx)
     for(let k=0;k<3;k++)total+=Math.abs(a[i+k]-b[j+k])
     count+=3
   }
   candidates.push({dx,dy,mean:+(total/count).toFixed(4)})
 }
 candidates.sort((a,b)=>a.mean-b.mean)
 const [best,next]=candidates
 const ok=best.dx===0&&best.dy===0&&best.mean<8&&next.mean>best.mean
 if(former)return {box,matched:ok,atZeroMAE:candidates.find(q=>!q.dx&&!q.dy).mean,best,nextMAE:next.mean}
 assert(ok,'Camera or background changed '+id+' '+JSON.stringify({box,best,next}))
 return {box,...best,nextMAE:next.mean}
}
// One-pixel samples from the untouched RGB frame, merging pinholes up to
// three pixels. Use a lower neutral threshold on the shaded walk paint.
function stripes(data,horizontal,index,lo,hi,minWidth=12,threshold=145){
 const list=[]
 for(let q=lo;q<=hi;q++){
   const fixed=typeof index==='function'?index(q):index
   const i=4*(horizontal?W*fixed+q:W*q+fixed)
   const r=data[i],g=data[i+1],b=data[i+2],low=Math.min(r,g,b)
   if(low<threshold||Math.max(r,g,b)-low>53)continue
   const last=list.at(-1)
   if(last&&q-last[1]<=4)last[1]=q
   else list.push([q,q])
 }
 return list.filter(([a,b])=>b-a+1>=minWidth).map(([a,b])=>({center:(a+b)/2,width:b-a+1}))
}
// Detect large red, near-square blobs with light letters in the centre.
// This is an optical witness, not an OCR read or legal certification.
function signs(data){
 const eligible=new Uint8Array(W*H),queue=new Uint32Array(W*H),out=[]
 for(let j=75;j<680;j++)for(let i=160;i<W-160;i++){
  const p=j*W+i,k=p*4,r=data[k],g=data[k+1],b=data[k+2]
  if(r>g+25&&r>1.65*g&&r>1.3*b&&b>.48*g) eligible[p]=1
 }
 for(let p=0;p<eligible.length;p++){
   if(!eligible[p])continue
   let lo=0,hi=0,left=W,right=0,top=H,bottom=0
   function step(q){if(eligible[q]){eligible[q]=0;queue[hi++]=q}}
   step(p)
   while(lo<hi){
    const v=queue[lo++],x=v%W,y=Math.floor(v/W)
    if(x<left)left=x
    if(x>right)right=x
    if(y<top)top=y
    if(y>bottom)bottom=y
    step(v-1);step(v+1);step(v-W);step(v+W)
   }
   const w=right-left+1,h=bottom-top+1
   if(w<12||h<12||w>265||h>265||hi<.28*w*h||w/h<.65||w/h>1.23)continue
   let white=0,n=0
   for(let j=Math.round(top+.34*h);j<top+.66*h;j++)for(let i=Math.round(left+.09*w);i<left+.91*w;i++){
     const k=(W*j+i)*4,r=data[k],g=data[k+1],b=data[k+2],min=Math.min(r,g,b)
     if(min>88&&Math.max(r,g,b)-min<55)white++
     n++
   }
   out.push({x:(left+right)/2,y:(top+bottom)/2,w,h,white:+(white/n).toFixed(3),red:+(hi/(w*h)).toFixed(3)})
 }
 return out
}
function visibleSigns(id,data,old){
 const leaving=id.startsWith('harvard-leave-')
 const faces=signs(data).filter(q=>q.x>=650&&q.x<=1640&&q.y>100&&q.y<590&&
   q.white>.23&&q.red>.40&&q.w>=32&&q.h>=32)
 assert.equal(faces.length,old||!leaving?1:0,'Review visible STOP faces '+id+' '+JSON.stringify(faces))
 if(!leaving&&!old){
   // Survey post tie projected at a stop-sign centre height of 2.50 m.
   const [x,y,minimum]={
     'harvard-eastbound':[1127,408,56],'harvard-westbound':[1178,421,52],
     'harvard-west-sign':[1074,353,110],'harvard-east-sign':[1050,381,100]
   }[id]
   const face=faces[0]
   assert(Math.abs(face.x-x)<=65&&Math.abs(face.y-y)<=58&&face.h>=minimum,
     'Sign did not move to the approach '+id+' '+JSON.stringify(face))
 }
 return faces
}
// Five longitudinal samples between the 2009 western walk alignments.
// The number and pitch of the rebuilt rungs are an art reconstruction.
// These fixed pixel positions check its rendering, not survey accuracy.
function crosswalk(data,old){
 const centers=[209,282,356,430,503,576,649,722,794]
 const rungs=[-12,-6,0,6,12].map(offset=>{
   const x=y=>Math.round(598+.0683*(y-209))+offset
   const runs=stripes(data,false,x,164,843,11,130)
   const ok=old?runs.length===0:runs.length===9&&runs.every((run,i)=>
     Math.abs(run.center-centers[i])<=6&&run.width>=12&&run.width<=25)
   return {offset,runs,ok}
 })
 const rails=[246,320,393,466,540,613,686,758].map(y=>{
   const runs=stripes(data,true,y,540,698,7,130)
   const expected=[563+.076*(y-246),638+.060*(y-246)]
   const ok=old?runs.length===0:runs.length===2&&runs.every((run,i)=>
     Math.abs(run.center-expected[i])<=5&&run.width>=8&&run.width<=18)
   return {y,runs,ok}
 })
 const bad=[...rungs,...rails].filter(q=>!q.ok)
 assert(!bad.length,'Western walk rungs and rails '+JSON.stringify(bad))
 return {barCount:rungs[0].runs.length,railCount:rails[0].runs.length,rungs,rails}
}
// The Strong capture shows a double yellow line through the junction
// and continuous white lane edges beyond the returns at both ends.
function throughPaint(data,old){
 const rows=[50,105,130,150,910,920,935,975,1020].map(y=>{
   const lines=[]
   for(const [lo,hi] of [[768,803],[1114,1156]]){
     lines.push(stripes(data,true,y,lo,hi,5,145))
   }
   const yellow=[0,1].map(j=>{
     let count=0
     for(let x=942+17*j;x<959+17*j;x++){
       const p=4*(y*W+x),r=data[p],g=data[p+1],b=data[p+2]
       if(r>g&&g>1.25*b&&r>120&&g>100&&b<130)count++
     }
     return count
   })
   const ok=old?yellow.every(n=>n>=5)&&lines.every(r=>r.length===1):yellow.every(n=>n===0)&&lines.every(r=>r.length===0)
   return {y,lines,yellow,ok}
 })
 assert(rows.every(r=>r.ok),'Through road stripe change '+JSON.stringify(rows.filter(r=>!r.ok)))
 return rows
}
function lines(data,old){
 // Projected endpoints in whitney-plan for the lane-fitted stripes
 // are (285,549) to (271,693) and (1669,383) to (1673,539).
 // The two former mirror pairs each show paint in BOTH travel lanes.
 const passes=[]
 for(const y of [410,430,450,470,490,580,600,620,640,660]){
   for(const west of [true,false]){
     const incoming=west===(y>540)
     const [a,b]=west?[165,525]:[1360,1785]
     const runs=stripes(data,true,y,a,b)
     const x=old?(west?477:1482):(west?278-.097*(y-621):1671+.0256*(y-460))
     const ok=old||incoming?
       runs.length===1&&Math.abs(runs[0].center-x)<=14&&runs[0].width>=20&&runs[0].width<=36:
       runs.length===0
     passes.push({west,y,incoming,x:+x.toFixed(1),runs,ok})
   }
 }
 const failed=passes.filter(p=>!p.ok)
 assert(!failed.length,'Unexpected paint on Harvard '+JSON.stringify(failed))
 // Check for accidental white bars across the two through lanes.
 const through=[812,844,876,1044,1076,1108].map(x=>({x,runs:stripes(data,false,x,350,720)}))
 assert(!through.some(q=>q.runs.length),'Unexpected paint across North Whitney '+JSON.stringify(through))
 const visible=incoming=>passes.filter(p=>p.incoming===incoming&&p.runs.length).length
 return {...crosswalk(data,old),throughPaint:throughPaint(data,old),inboundScans:visible(true),departureScans:visible(false),passes,through}
}
const pages=[],report={sets:[],pages:[]}
async function compare(id,a,b,before,after){
 const gap=86,c=createCanvas(W,(H+gap)*2),p=c.getContext('2d')
 const tops=[gap,H+gap*2]
 for(const [j,picture] of [a,b].entries()){
    const y=tops[j]-gap,label=(j?after:before).name
    p.fillStyle='#102328';p.fillRect(0,y,W,gap)
    p.fillStyle=j?'#a6ebd0':'#ffcf86';p.fillRect(0,y,10,gap)
    p.font='bold 35px "Helvetica Neue", Arial, sans-serif';p.textBaseline='middle';p.textAlign='left'
    p.fillText(j?'AFTER':'BEFORE',37,y+43)
    p.fillStyle='#f6fcfc';p.font='37px "Helvetica Neue", Arial, sans-serif'
    const title='Harvard at N. Whitney   /   '+names[id],n=p.measureText(title).width
    p.fillText(title,222,y+43)
    p.textAlign='right';p.fillStyle='#d7e4e6';p.font='32px "Helvetica Neue", Arial, sans-serif'
    assert(n+p.measureText(label).width<1590,'Caption overlap')
    p.fillText(label,W-36,y+43)
    p.drawImage(picture.img,0,tops[j])
 }
 const png=c.toBuffer('image/png')
 p.clearRect(0,0,W,c.height);p.drawImage(await loadImage(png),0,0)
 for(const [j,s] of [a,b].entries())
   assert(s.data.equals(Buffer.from(p.getImageData(0,tops[j],W,H).data)),'PNG panel mismatch '+s.file)
 const file=id+'.png'
 pages.push({file,png});report.pages.push({file,sha256:sha(png),tops})
}
for(const set of extra?['views','extra']:['views']){
 const record=controls[set],csv=read(new URL(set+'.csv',import.meta.url))
 assert.equal(sha(csv),record.sha,'Camera file changed '+set)
 const before=player(record.source),after=baseline?before:player(set==='views'?folder:extra)
 assert.equal(before.name,controls.player)
 if(!baseline)assert.notEqual(after.name,before.name,'Strong cannot serve as the revised build')
 if(set==='extra')assert.equal(after.name,report.sets[0].after.name,'Different players for supplemental angles')
 const rows=csv.toString().trim().split(/\r?\n/)
 assert.deepEqual(rows.map(r=>r.split(',')[0]),Object.keys(record.hashes),'Expected all original views')
 const checks=[]
 for(const row of rows){
   const id=row.split(',')[0]
   const a=await frame(before.path,id,record.hashes[id]),b=baseline?a:await frame(after.path,id)
   const check={id,row,original:a.hash,updated:baseline?null:b.hash}
   if(id==='whitney-plan'){
     check.old=lines(a.data,true)
     if(!baseline)check.new=lines(b.data,false)
   }else{
     check.registration=registration(id,a.data,b.data)
     if(initialWindows[id]!==anchors[id])check.formerWindow=registration(id,a.data,b.data,true)
   }
   if(id.startsWith('harvard-')){
      check.stopFaces={before:visibleSigns(id,a.data,true),after:baseline?null:visibleSigns(id,b.data,false)}
   }
   if(names[id]&&!baseline){
      assert(!a.data.equals(b.data),'Identical view '+id)
      if(!inspect)await compare(id,a,b,before,after)
   }
   checks.push(check)
 }
 report.sets.push({set,before,after,csv:record.sha,checks})
}
if(!inspect){
 mkdirSync(dest)
 for(const {file,png} of pages)write(join(dest,file),png,{flag:'wx'})
 write(join(dest,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'})
}
const shots=report.sets.flatMap(s=>s.checks),plan=shots.find(r=>r.id==='whitney-plan')
const anchorsTested=shots.filter(s=>s.registration)
const summary=paint=>paint&&({crossingBars:paint.barCount,rails:paint.railCount,inboundScans:paint.inboundScans,departureScans:paint.departureScans})
const faces=shots.filter(s=>s.stopFaces).map(s=>[s.id,s.stopFaces.before.length,s.stopFaces.after?.length])
console.log(JSON.stringify({dest,player:report.sets[0].after.name,views:shots.length,
  registered:anchorsTested.length,maxMAE:Math.max(...anchorsTested.map(q=>q.registration.mean)),
  formerWindowMAE:Object.fromEntries(anchorsTested.filter(q=>q.formerWindow).map(q=>[q.id,q.formerWindow.atZeroMAE])),
  detectedInAperture:{before:summary(plan.old),after:summary(plan.new),faces},panels:pages.map(p=>p.file)},null,2))

