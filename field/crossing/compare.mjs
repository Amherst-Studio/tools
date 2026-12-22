// At repository root. Validate all 16 control PNGs and compare 15 open views.
// node .../compare.mjs --inspect --baseline
// node .../compare.mjs --inspect output/NEW_CAPTURE [path/to/adjusted/views.csv]
// node .../compare.mjs NEW_DIRECTORY output/NEW_CAPTURE [path/to/adjusted/views.csv]
import assert from 'node:assert/strict'
import {readFileSync as read,writeFileSync as write,existsSync,mkdirSync} from 'node:fs'
import {join,basename} from 'node:path'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {sha,matched,cameraRows} from './match.mjs'

const [dest,folder,applied]=process.argv.slice(2)
const inspect=dest==='--inspect',baseline=folder==='--baseline'
assert(dest&&folder&&(!baseline||inspect),'Supply --inspect --baseline or a destination and a new GableTour capture')
assert(inspect||!existsSync(dest),'Choose a new comparison directory')
const control=JSON.parse(read(new URL('camera-controls.json',import.meta.url)))
const W=1920,H=1080,caption=90
const excluded={'ramp-oblique':'Tree obscures the original camera. No visual acceptance from this angle.'}
const keys={
 'ramp-south':'Driving south toward the crossing',
 'field-reverse':'The crossing from the school',
 'ramp-west-side':'West landing from the sidewalk',
 'ramp-west-toe':'The western edge of the crossing',
 'ramp-east-toe':'The eastern edge of the crossing',
 'ramp-plan':'Crossing and landings'
}
// Stable background details. The plan and long lenses contain almost
// entirely revised ground, so inspect paint coverage separately there.
const anchors={
 'ramp-south':[40,25,63,52], 'ramp-north':[67,15,92,44],
 'field-crossing':[25,33,51,47], 'field-reverse':[66,16,85,42],
 'ramp-to-school':[35,24,59,40], 'ramp-to-drive':[65,8,98,34],
 'ramp-west-side':[63,1,81,11], 'ramp-east-side':[28,1,52,11],
 'ramp-west-toe':[56,1,79,13], 'ramp-east-toe':[30,1,54,6],
 'ramp-stencil':[36,28,55,45]
}
const over=new Set(['ramp-plan','ramp-near','ramp-far','ramp-return'])
const ctx=createCanvas(W,H).getContext('2d')
function player(path){
 const run=read(join(path,'run.txt'),'utf8'),log=read(join(path,'game.log'),'utf8')
 const app=log.match(/^Mono path\[0\] = '(.+\.app)\/Contents\/Resources\/Data\/Managed'/m)?.[1]
 assert(app&&/AMHERST device .* Metal 1920x1080 offscreen=True/.test(run),'Missing native Metal 1080p record '+path)
 assert(!/AMHERST failed|Exception:|Shader error:|ERROR: Shader|AMHERST FilteredPaint fallback/i.test(log),'Player error '+path)
 return {path,name:basename(app,'.app'),app:existsSync(app)?app:basename(app)}
}
const before=player(control.source),after=baseline?before:player(folder)
assert.equal(before.name,control.player)
if(!baseline)assert.notEqual(after.name,before.name,'The revised player cannot be Schoolyard')
const {content,report:poses}=matched(after.app)
assert.equal(poses.source,control.views,'Schoolyard camera manifest drifted')
assert.equal(poses.oldGround,control.overpasses)
if(applied)assert.equal(sha(read(applied)),poses.matched,'Unexpected submitted camera file')
const rows=cameraRows(content)
assert.deepEqual(rows.map(r=>r.id),Object.keys(control.hashes))
const receipt={before,after,size:[W,H],excluded,poses,submittedCSV:applied||null,views:[],pairs:[]}
async function frame(dir,id,expected){
 const file=join(dir,id+'.png'),bytes=read(file),sha256=sha(bytes)
 if(expected)assert.equal(sha256,expected,'Changed original image '+file)
 assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a')
 const img=await loadImage(bytes)
 assert.deepEqual([img.width,img.height],[W,H],file)
 ctx.clearRect(0,0,W,H);ctx.drawImage(img,0,0)
 const data=Buffer.from(ctx.getImageData(0,0,W,H).data)
 return {file,sha256,data,img}
}
function registration(id,a,b){
 const box=anchors[id].map((q,i)=>Math.round(q*(i%2?10.8:19.2)))
 const [left,top,right,bottom]=box
 let best={mean:Infinity}
 for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){
   let total=0,count=0
   for(let y=top;y<bottom;y+=3)for(let x=left;x<right;x+=3){
     const i=4*(y*W+x),j=i+4*(dy*W+dx)
     for(let k=0;k<3;k++)total+=Math.abs(a[i+k]-b[j+k])
     count+=3
   }
   if(total/count<best.mean)best={dx,dy,mean:total/count}
 }
 assert(best.dx===0&&best.dy===0&&best.mean<8,'Review camera or changed background '+id+' '+JSON.stringify(best))
 return {box,...best,mean:+best.mean.toFixed(4)}
}
// Sample between the rails, clear of the tactile surfaces. Consolidate
// pinholes <= 3 px but keep the much larger asphalt gaps between bars.
function stripes(id,data,check){
 const d=id==='ramp-plan'?421:390
 const lines=[]
 // The telephoto lens magnifies the Horizon terrain's 0.54 m offset.
 // Test the same interior band in both releases, avoiding the upper rail.
 const rows=id==='ramp-far'?[566,572,578,584,590]:[528,534,540,546,552]
 for(const y of rows){
   const runs=[]
   for(let x=960-d;x<=960+d;x++){
     const i=4*(W*y+x),r=data[i],g=data[i+1],b=data[i+2]
     const lo=Math.min(r,g,b)
     if(lo<=145||Math.max(r,g,b)-lo>=46)continue
     const last=runs.at(-1)
     if(last&&x-last[1]<=4)last[1]=x
     else runs.push([x,x])
   }
   const paint=runs.filter(([a,b])=>b-a>=17)
   const centers=paint.map(([a,b])=>(b+a)/2)
   const widths=paint.map(([a,b])=>b-a+1)
   const pitch=centers.slice(1).map((v,i)=>v-centers[i])
   const seven=paint.length===7&&widths.every(w=>w>=46&&w<=75)&&pitch.every(v=>v>=98&&v<=137)
   lines.push({y,centers,widths,seven})
 }
 const accepted=lines.filter(s=>s.seven).length
 if(check)assert(accepted>=4,'Review stripe visibility '+id+' '+JSON.stringify(lines))
 else assert.equal(accepted,0,'Schoolyard unexpectedly looks like the new crossing')
 return {accepted,lines}
}
async function comparePair(id,a,b){
 const page=createCanvas(W,(H+caption)*2),c=page.getContext('2d')
 for(const [index,picture] of [a,b].entries()){
   const y=index*(H+caption),player=index?after.name:before.name
   c.fillStyle='#13262a';c.fillRect(0,y,W,caption)
   c.fillStyle=index?'#a6ebd0':'#ffcf86';c.fillRect(0,y,11,caption)
   c.font='bold 35px "Helvetica Neue", Arial, sans-serif'
   c.textBaseline='middle';c.textAlign='left'
   c.fillText(index?'AFTER':'BEFORE',36,y+45)
   c.fillStyle='#f6fcfc';c.font='37px "Helvetica Neue", Arial, sans-serif'
   const title='Wildwood   /   '+keys[id],width=c.measureText(title).width
   c.fillText(title,222,y+45)
   c.textAlign='right';c.fillStyle='#d7e4e6';c.font='32px "Helvetica Neue", Arial, sans-serif'
   assert(width+c.measureText(player).width<1590,'Caption overlap')
   c.fillText(player,W-36,y+45)
   c.drawImage(picture.img,0,y+caption)
 }
 const png=page.toBuffer('image/png')
 c.clearRect(0,0,W,page.height);c.drawImage(await loadImage(png),0,0)
 const tops=[caption,H+caption*2]
 for(const [j,picture] of [a,b].entries())
   assert(picture.data.equals(Buffer.from(c.getImageData(0,tops[j],W,H).data)),'PNG sample mismatch '+picture.file)
 const file=id+'.png'
 if(!inspect)write(join(dest,file),png,{flag:'wx'})
 receipt.pairs.push({file,sha256:sha(png),tops})
}
if(!inspect)mkdirSync(dest)
for(const {id,row} of rows){
 const a=await frame(before.path,id,control.hashes[id])
 const b=baseline?a:await frame(after.path,id)
 if(excluded[id])continue
 const record={id,row,control:a.sha256,updated:baseline?null:b.sha256}
 if(anchors[id])record.anchor=registration(id,a.data,b.data)
 else{
   assert(over.has(id),'No review rule for '+id)
   record.before=stripes(id,a.data,false)
   if(!baseline)record.after=stripes(id,b.data,true)
 }
 if(keys[id]&&!baseline){
   assert(!a.data.equals(b.data),'Identical captures in '+id)
   await comparePair(id,a,b)
 }
 receipt.views.push(record)
}
assert.equal(receipt.views.length,15)
if(!inspect)write(join(dest,'report.json'),JSON.stringify(receipt,null,2)+'\n',{flag:'wx'})
console.log(JSON.stringify({dest,player:after.name,cameraCSV:poses.matched,submittedCSV:applied||null,
 views:receipt.views.length,excluded,registered:receipt.views.filter(v=>v.anchor).length,
 largestBackgroundDifference:Math.max(...receipt.views.map(v=>v.anchor?.mean||0)),
 rowsWithSevenBars:receipt.views.filter(v=>v.before).map(v=>[v.id,v.before.accepted,v.after?.accepted]),
 pairs:receipt.pairs.map(p=>p.file)},null,2))
