// From project root. Uses the native Westgate control captures unchanged.
// node scripts/field/strong/compare.mjs --inspect --baseline [--extra]
// node scripts/field/strong/compare.mjs --inspect output/NEW_VIEWS [output/NEW_EXTRA]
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
const evidence=read('scripts/field/strong/evidence.json')
assert.equal(sha(evidence),controls.evidence,'Survey evidence changed. Check all plan projections.')
const W=1920,H=1080,ctx=createCanvas(W,H).getContext('2d')
const names={
 'strong-exit':'Approaching Strong Street',
 'strong-stop':'At the stop line',
 'strong-walk-east':'From the west sidewalk',
 'strong-walk-west':'From the east sidewalk',
 'strong-plan':'Crossing and stop lines',
 'strong-east-toe':'East landing',
 'strong-stop-bank':'Stop sign at the exit'
}
// Percentages of an unchanged part of each image. The vertical frame is
// occupied almost entirely by reconstructed pavement. Its independent
// witness is the position of all twelve bars and the single stop line.
const anchors={
 'strong-exit':[6,21,30,44], 'strong-stop':[11,12,35,36],
 'strong-eastbound':[11,18,30,44], 'strong-westbound':[58,16,77,44],
 'strong-walk-east':[20,20,40,41], 'strong-walk-west':[16,16,41,40],
 'strong-post':[9,12,29,38], 'strong-inbound':[68,14,92,37],
 'strong-oblique':[23,2,36,9],
 'strong-west-toe':[30,2,49,17], 'strong-east-toe':[76,2,96,12],
 'strong-stop-bank':[10,10,31,38], 'strong-pole':[65,28,84,58]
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
// One-pixel samples from the untouched RGB frame, merging pinholes up to
// three pixels. Dirt, road grain and thin seams are narrower than 12 px.
function stripes(data,horizontal,index,lo,hi){
 const list=[]
 for(let q=lo;q<=hi;q++){
   const i=4*(horizontal?W*index+q:W*q+index)
   const r=data[i],g=data[i+1],b=data[i+2],low=Math.min(r,g,b)
   if(low<145||Math.max(r,g,b)-low>53)continue
   const last=list.at(-1)
   if(last&&q-last[1]<=4)last[1]=q
   else list.push([q,q])
 }
 return list.filter(([a,b])=>b-a+1>=12).map(([a,b])=>({center:(a+b)/2,width:b-a+1}))
}
function lines(data,old){
 // Projected survey centers at y420 in strong-plan. A 1 m displacement
 // spans roughly 77 pixels. These limits test appearance, not legal size.
 const expected=[394,501,601,706,806,908,1011,1120,1216,1321,1420,1525]
 const rows=(old?[500,510,520,530,540]:[398,409,420,431,442]).map(y=>{
   const runs=stripes(data,true,y,210,1630)
   const pitch=runs.slice(1).map((r,i)=>r.center-runs[i].center)
   const ok=old?runs.length===14&&runs.every(r=>r.width>=25&&r.width<=40):
     runs.length===12&&runs.every((r,i)=>Math.abs(r.center-expected[i])<=24&&r.width>=20&&r.width<=61)&&pitch.every(p=>p>=84&&p<=123)
   return {y,runs,ok}
 })
 // The old isolated stop stripe passes through these columns at y924–1010.
 // The surveyed diagonal runs from (932,606) to (1483,641). At x1035
 // and x1055 the extended longitudinal white edge also crosses the lower
 // window. Verify that edge independently by its width and opposite slope.
 const stop=[975,995,1015,1035,1055].map(x=>{
   const edgeY=!old&&(x===1035?1009.5:x===1055?962.5:0)
   const runs=stripes(data,false,x,565,edgeY?874:1023)
   const edge=edgeY?stripes(data,false,x,875,1023):[]
   if(edgeY)assert(edge.length===1&&Math.abs(edge[0].center-edgeY)<7&&edge[0].width>=17&&edge[0].width<=30,
     'Missing lane edge or extra stripe at x'+x+' '+JSON.stringify(edge))
   const target=606+(x-932)*35/551
   // Old ladder has a second rail at y610 and a narrower white run just
   // below it. Exclude that rail and the bars which overlap it.
   const legacy=stripes(data,false,x,626,1023)
   const ok=old?legacy.length===2&&legacy[0].center<695&&legacy[1].center>880:
     runs.length===1&&Math.abs(runs[0].center-target)<=25&&runs[0].width>=19&&runs[0].width<=63
   return {x,runs:old?legacy:runs,edge,ok}
 })
 if(!old)assert(stop[3].edge[0].center-stop[4].edge[0].center>=40,
   'Expected a longitudinal lane edge in the lower aperture')
 const tally=checks=>checks.filter(r=>r.ok).length
 assert(tally(rows)>=4,'Check visible crossing bars '+JSON.stringify(rows))
 assert(tally(stop)>=4,'Check stop line or old paint '+JSON.stringify(stop))
 const measured=checks=>checks.find(r=>r.ok).runs.length
 return {bars:measured(rows),stopLines:measured(stop),barSamples:tally(rows),stopSamples:tally(stop),rows,stop}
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
    const title='Wildwood   /   '+names[id],n=p.measureText(title).width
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
 if(!baseline)assert.notEqual(after.name,before.name,'Westgate cannot serve as the revised build')
 if(set==='extra')assert.equal(after.name,report.sets[0].after.name,'Different players for supplemental angles')
 const rows=csv.toString().trim().split(/\r?\n/)
 assert.deepEqual(rows.map(r=>r.split(',')[0]),Object.keys(record.hashes),'Expected all original views')
 const checks=[]
 for(const row of rows){
   const id=row.split(',')[0]
   const a=await frame(before.path,id,record.hashes[id]),b=baseline?a:await frame(after.path,id)
   const check={id,row,original:a.hash,updated:baseline?null:b.hash}
   if(id==='strong-plan'){
     check.old=lines(a.data,true)
     if(!baseline)check.new=lines(b.data,false)
   }else check.registration=registration(id,a.data,b.data)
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
const shots=report.sets.flatMap(s=>s.checks),plan=shots.find(r=>r.id==='strong-plan')
const anchorsTested=shots.filter(s=>s.registration)
const summary=paint=>paint&&({bars:paint.bars,stopLines:paint.stopLines,barSamples:paint.barSamples,stopSamples:paint.stopSamples})
console.log(JSON.stringify({dest,player:report.sets[0].after.name,views:shots.length,
  registered:anchorsTested.length,maxMAE:Math.max(...anchorsTested.map(q=>q.registration.mean)),
  detectedInAperture:{before:summary(plan.old),after:summary(plan.new)},panels:pages.map(p=>p.file)},null,2))
