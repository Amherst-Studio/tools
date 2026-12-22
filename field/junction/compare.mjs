// Main Street at North and South Whitney. Run from the repository root.
// node scripts/field/junction/compare.mjs --inspect --baseline
// node scripts/field/junction/compare.mjs --inspect output/junction-trial
// node scripts/field/junction/compare.mjs output/pairs output/junction-final-views output/junction-final-extra [output/junction-final-landmarks]
// A prefix expands to -views, -extra and -landmarks. Originals are read only.
import assert from 'node:assert/strict'
import {readFileSync as read,writeFileSync as write,existsSync,mkdirSync,readdirSync} from 'node:fs'
import {join,basename} from 'node:path'
import {createHash} from 'node:crypto'
import {createCanvas,loadImage} from '@napi-rs/canvas'
const [dest,folder,extra,homes,...rest]=process.argv.slice(2)
const inspect=dest==='--inspect',baseline=folder==='--baseline'
assert(!rest.length&&dest&&folder&&(!baseline||inspect&&!extra),'Supply destination or --inspect followed by --baseline or capture prefix or explicit folders')
assert(inspect||!existsSync(dest),'Choose a fresh output folder')
const sha=buf=>createHash('sha256').update(buf).digest('hex')
const controls=JSON.parse(read(new URL('camera-controls.json',import.meta.url)))
const W=1920,H=1080,ctx=createCanvas(W,H).getContext('2d')
const sets=['views','extra','landmarks']
const inputs=baseline?sets.map(s=>controls[s].source):
  extra||existsSync(join(folder,'run.txt'))?[folder,extra,homes].filter(Boolean):sets.map(s=>folder+'-'+s)
const names={
 'junction-from-north':'Entering from North Whitney',
 'junction-leave-south':'Leaving toward South Whitney',
 'junction-walk-nw':'North crossing · Facing east',
 'junction-plan':'Both crossings from above',
 'junction-toward-west':'Looking west along Main',
 'junction-west-main':'Southwest corner',
 'junction-east-main':'Southeast corner',
 'junction-west-drive':'Southwest driveway',
 'junction-east-corner':'Southeast entrance'
}
// Static regions outside the two changing building footprints, in percent.
// Main and extra retain an anchor on each perspective view. The vertical
// inspection is checked by absolute paint coordinates instead. Some
// close-ups of the two houses contain no unchanged background.
const anchors={
 'junction-from-north':[4,22,21,47], 'junction-from-south':[5,20,22,45],
 'junction-main-east':[5,25,19,48], 'junction-main-west':[72,25,92,46],
 'junction-leave-north':[71,16,92,41], 'junction-leave-south':[41,28,57,49],
 'junction-walk-ne':[75,12,81,38], 'junction-walk-nw':[64,15,85,39],
 'junction-walk-se':[68,13,83,40], 'junction-walk-sw':[9,15,27,39],
 'junction-oblique':[30,46,54,72],
 'junction-sign-north':[15,23,32,42], 'junction-sign-south':[69,21,88,44],
 'junction-lip-ne':[70,5,93,25], 'junction-lip-sw':[78,2,94,20],
 'junction-blade':[64,13,79,42],
 'junction-roofs-north':[15,14,38,44], 'junction-roofs-south':[62,2,91,10],
 'junction-toward-east':[6,7,26,32], 'junction-toward-west':[75,13,95,37],
 'junction-east-main':[83,31,96,51], 'junction-west-drive':[84,14,96,45],
 'junction-east-drive':[76,26,92,53], 'junction-west-corner':[83,20,94,54],
 'junction-east-corner':[2,22,15,44]
}
// Two original building boxes, three independent areas each. A camera
// can align while a separate cached shell still occludes the fitted house.
const legacy={
 'junction-west-door':[21584,430,130,1450,810],
 'junction-west-side':[21584,340,135,864,643],
 'junction-west-corner':[21584,750,254,1250,681],
 'junction-east-door':[21505,440,105,1340,830],
 'junction-east-side':[21505,936,335,1511,781],
 'junction-east-main':[21505,702,432,1210,682]
}
function changed(id,a,b){
 const [building,x1,y1,x2,y2]=legacy[id]
 let n=0,same=0,total=0
 for(let y=y1;y<y2;y++)for(let x=x1;x<x2;x++){
   let peak=0
   for(let j=0;j<3;j++){
     const i=4*(W*y+x)+j,d=Math.abs(a[i]-b[i])
     if(d>peak)peak=d
     total+=d
   }
   if(peak<=6)same++
   n++
 }
 const mean=total/(3*n),fraction=same/n
 const ok=baseline?mean===0:mean>=12&&fraction<.50
 return {building,area:[x1,y1,x2,y2],mean:+mean.toFixed(4),withinSix:+fraction.toFixed(5),ok}
}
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
function registration(id,a,b){
 const box=anchors[id].map((p,k)=>Math.round(p*(k%2?10.8:19.2)))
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
 assert(best.dx===0&&best.dy===0&&best.mean<8&&next.mean>best.mean,'Camera or background changed '+id+' '+JSON.stringify({box,best,next}))
 return {box,...best,nextMAE:next.mean}
}
// Large visible red plaques with light lettering. Recheck the letters
// and the precise support contacts visually in the paired native frames.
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
const expected={
 'junction-from-north':[[1182,436],[1132,442]],
 'junction-from-south':[[1170,436],[1129,430]],
 'junction-leave-north':[[1201,432],null],
 'junction-leave-south':[[1257,389],null],
 'junction-main-east':[null,null], 'junction-main-west':[null,null],
 'junction-sign-north':[[1038,330],[881,355]],
 'junction-sign-south':[[1002,381],[907,360]]
}
function faces(id,data,old){
 const hit=signs(data).filter(q=>q.y>=140&&q.y<600&&q.w>=32&&q.h>=32&&q.white>.23&&q.red>.40)
 const aim=expected[id][old?0:1]
 assert.equal(hit.length,aim?1:0,'Review STOP faces '+id+' '+JSON.stringify(hit))
 if(aim){
   const [x,y]=aim,q=hit[0]
   assert(Math.abs(x-q.x)<35&&Math.abs(y-q.y)<42&&q.h>=(id.includes('-sign-')?92:38),'Unexpected STOP shift '+id+' '+JSON.stringify(q))
 }
 return hit
}
function runs(lo,hi,match,min=3,bridge=1){
 const found=[]
 for(let i=lo;i<=hi;i++){
   if(!match(i))continue
   const tail=found.at(-1)
   if(tail&&i<=tail[1]+bridge+1)tail[1]=i
   else found.push([i,i])
 }
 return found.filter(([a,b])=>b-a+1>=min).map(([a,b])=>({center:(a+b)/2,width:b-a+1}))
}
function white(data,x,y,min=144){
 const k=4*(y*W+x),r=data[k],g=data[k+1],b=data[k+2],lo=Math.min(r,g,b)
 return lo>=min&&Math.max(r,g,b)-lo<=19
}
function yellow(data,x,y){
 const k=4*(y*W+x),r=data[k],g=data[k+1],b=data[k+2]
 return r>g&&g>1.25*b&&r>120&&g>100&&b<140
}
function stops(data,old){
 // Fixed apertures surrounding the original and proposed bar ends.
 // Require five samples within each approach and none on departures.
 const stations=[
  [true,true,[919,932,945,958,971],x=>old?182+.095*(x-940):180+.027*(x-946)],
  [true,false,[1005,1019,1033,1047,1061],x=>191+.095*(x-1041)],
  [false,true,[957,969,981,993,1005],x=>old?824+.08*(x-990):848+.035*(x-982)],
  [false,false,[860,874,888,902,916],x=>818+.08*(x-890)]
 ]
 const tests=[]
 for(const [north,inbound,xs,aim] of stations)for(const x of xs){
   const r=runs(north?140:803,north?223:891,y=>white(data,x,y),7)
   const ok=old||inbound?r.length===1&&r[0].width>=10&&r[0].width<=19&&Math.abs(r[0].center-aim(x))<=5:r.length===0
   tests.push({north,inbound,x,r,ok})
 }
 assert(tests.every(q=>q.ok),'Unexpected bar paint '+JSON.stringify(tests.filter(q=>!q.ok)))
 const samples=inbound=>tests.filter(t=>t.inbound===inbound&&t.r.length).length
 return {inbound:samples(true),outbound:samples(false),tests}
}
function road(data,old){
 // The existing double yellow on Main continues on both sides of the
 // junction. No stop line should ever cross the through lanes here.
 const main=[200,440,630,720,1190,1350,1450,1650].map(x=>{
   const r=runs(510,565,y=>yellow(data,x,y),3,0)
   const ok=r.length===2&&r.every(t=>t.width<=7)&&Math.abs(r[1].center-r[0].center-9)<2
   return {x,r,ok}
 })
 const clear=[481,498,515,571,588,605].map(y=>({y,r:runs(630,1280,x=>white(data,x,y),8)}))
 assert(main.every(q=>q.ok)&&clear.every(q=>!q.r.length),'Main through paint '+JSON.stringify({main,clear}))
 const south=[900,930,960,985,1020,1040].map(y=>{
   const r=runs(890,965,x=>yellow(data,x,y),3,0)
   return {y,r,ok:old?r.length===2:r.length===0}
 })
 assert(south.every(q=>q.ok),'South Whitney centerline '+JSON.stringify(south))
 return {main,clear,south}
}
// Geometric predictions for the calibrated plan lens. Test five separate
// sections across each ladder. Keep both oblique end cuts out of the scans.
// The photographic fit is inferred, especially the southern bar count.
function ladder(data,old,north){
 const centers=north?[792,848,906,966,1024,1086,1143,1203]:[790,846,908,972]
 const sections=north?[335,338,341,344,347]:[752,755,758,761,764]
 const rows=sections.map(y=>{
   const r=runs(north?746:685,north?1250:1012,x=>white(data,x,y),7)
   const ok=old?!r.length:r.length===centers.length&&r.every((t,i)=>Math.abs(t.center-centers[i])<=4&&t.width>=8&&t.width<=16)
   return {y,r,ok}
 })
 const witness=north?[[883,304,360],[940,305,361],[995,306,362],[1053,308,363],[1117,310,364]]:
   [[737,744,792],[805,742,792],[863,741,792],[922,740,792],[991,739,793]]
 const rails=witness.map(([x,a,b])=>{
   const r=runs(a-13,b+12,y=>white(data,x,y),7)
   const ok=old?!r.length:r.length===2&&r.every((t,i)=>Math.abs(t.center-(i?b:a))<=4&&t.width>=8&&t.width<=16)
   return {x,r,ok}
 })
 const bad=[...rows,...rails].filter(q=>!q.ok)
 assert(!bad.length,(north?'North':'South')+' crossing '+JSON.stringify(bad))
 return {rungs:rows[0].r.length,rails:rails[0].r.length,rows,columns:rails}
}
function paint(data,old){
 return {stops:stops(data,old),main:road(data,old),north:ladder(data,old,true),south:ladder(data,old,false)}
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
    const title='Main Street   /   '+names[id],n=p.measureText(title).width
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
for(const [index,path] of inputs.entries()){
 const set=sets[index],record=controls[set],csv=read(new URL(set+'.csv',import.meta.url))
 assert.equal(sha(csv),record.sha,'Camera file changed '+set)
 const before=player(record.source),after=baseline?before:player(path)
 assert.equal(before.name,controls.player)
 if(!baseline)assert.notEqual(after.name,before.name,'Whitney is the original player')
 if(index>0)assert.equal(after.name,report.sets[0].after.name,'Different players across sets')
 const rows=csv.toString().trim().split(/\r?\n/)
 assert.deepEqual(rows.map(r=>r.split(',')[0]),Object.keys(record.hashes),'Expected all original views')
 const ids=Object.keys(record.hashes).map(id=>id+'.png').sort()
 for(const p of [before,after])
   assert.deepEqual(readdirSync(p.path).filter(s=>s.endsWith('.png')).sort(),ids,'Missing or extra camera ID in '+p.path)
 const checks=[]
 for(const row of rows){
   const id=row.split(',')[0]
   const a=await frame(before.path,id,record.hashes[id]),b=baseline?a:await frame(after.path,id)
   const check={id,row,original:a.hash,updated:baseline?null:b.hash}
   if(id==='junction-plan'){
     check.old=paint(a.data,true)
     if(!baseline)check.new=paint(b.data,false)
   }else if(anchors[id])check.registration=registration(id,a.data,b.data)
   if(expected[id])check.stopFaces={before:faces(id,a.data,true),after:baseline?null:faces(id,b.data,false)}
   if(legacy[id])check.shell=changed(id,a.data,b.data)
   if(names[id]&&!baseline){
      assert(!a.data.equals(b.data),'Identical view '+id)
      if(!inspect)await compare(id,a,b,before,after)
   }
   checks.push(check)
 }
 report.sets.push({set,before,after,csv:record.sha,checks})
}
const shots=report.sets.flatMap(s=>s.checks),plan=shots.find(r=>r.id==='junction-plan')
const registered=shots.filter(s=>s.registration),houses=shots.filter(s=>s.shell)
assert.equal(registered.length,[11,18,25][inputs.length-1])
assert.equal(houses.length,inputs.length===3?6:0)
const summary=p=>p&&({north:[p.north.rungs,p.north.rails],south:[p.south.rungs,p.south.rails],inbound:p.stops.inbound,departures:p.stops.outbound})
const signCount=shots.filter(q=>q.stopFaces).map(q=>[q.id,q.stopFaces.before.length,q.stopFaces.after?.length])
const stale=houses.filter(h=>!h.shell.ok).map(h=>h.id)
assert(!stale.length,'Obsolete wall or expected change missing '+JSON.stringify(stale))
if(!inspect){
 mkdirSync(dest)
 for(const {file,png} of pages)write(join(dest,file),png,{flag:'wx'})
 write(join(dest,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'})
}
console.log(JSON.stringify({dest,player:report.sets[0].after.name,views:shots.length,
  registered:registered.length,maxMAE:Math.max(...registered.map(q=>q.registration.mean)),
  landmarks:houses.map(h=>[h.id,h.shell.mean,h.shell.withinSix]),
  detectedInAperture:{before:summary(plan.old),after:summary(plan.new),signCount},panels:pages.map(p=>p.file)},null,2))

