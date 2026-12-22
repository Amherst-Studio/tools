// Run from the repository root with the Grove baseline and the new 14-view GableTour.
// node scripts/wildwood/pairs.mjs NEW_DIRECTORY output/<after> [--candidate]
// node scripts/wildwood/pairs.mjs NEW_DIRECTORY --baseline
// node scripts/wildwood/pairs.mjs --inspect --baseline  (read only)
import {join} from 'node:path'
import {mkdirSync,readFileSync as read,writeFileSync as write,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import assert from 'node:assert/strict'
const [out,other,mode]=process.argv.slice(2)
assert(out&&other&&(!mode||mode==='--candidate'),'Expected a fresh output directory and a 14-frame capture folder')
const inspect=out==='--inspect'
assert(inspect||!existsSync(out),'Output already exists')
const baseline=other==='--baseline',W=1920,H=1080,header=84
const sha=data=>createHash('sha256').update(data).digest('hex')
const fixed=JSON.parse(read(new URL('before.json',import.meta.url)))
const csv=read(new URL('views.csv',import.meta.url))
assert.equal(sha(csv),fixed.manifest,'Camera rows have changed')
const rows=csv.toString().trim().split(/\r?\n/).map(line=>{
 const [id,...p]=line.split(','),[x,z,tx,tz,lift,fov,aim]=p.map(Number)
 return {id,x,z,tx,tz,lift,fov,aim}
})
assert.equal(rows.length,14)
assert.deepEqual(rows.map(r=>r.id),Object.keys(fixed.hashes))
const keys=new Map([
 ['wild-plan','The full drop-off loop'],['wild-island','The west island and crossing'],
 ['wild-flag','Flagpole and footpath'],['wild-east','The east turn'],
 ['wild-return','Return lane']
])
const report={version:baseline?'baseline':mode?'candidate':'release',width:W,height:H,header,views:[],pairs:[],
 note:'These are native daylight renders at matched camera positions. The control PNG hashes and camera manifest are pinned. Reported scene color samples are diagnostic only. Source panels are decoded and checked byte for byte against the composite.'}
const numeric=n=>+n.toFixed(5)
async function capture(path,control){
 const log=read(join(path,'game.log'),'utf8'),run=read(join(path,'run.txt'),'utf8')
 const app=log.match(/^Mono path\[0\] = '(.+\.app)\/Contents\/Resources\/Data\/Managed'/m)?.[1]
 assert(app,'Missing app path '+path)
 const player=app.split('/').pop().slice(0,-4)
 assert(!/AMHERST failed|NullReferenceException|Unhandled Exception:|Shader error:/i.test(log),path+' contains player errors')
 assert(/AMHERST device .* Metal 1920x1080 offscreen=True/.test(run),'Expected native offscreen Metal frame '+path)
 if(control)assert.equal(player,'Amherst Grove')
 else{
  assert.notEqual(player,'Amherst Grove','Use a revised player')
  assert(player.startsWith('Amherst '),'Unexpected app '+player)
  if(!mode)assert.equal(player,'Amherst Wildwood','Final pairs require the Wildwood player. Use --candidate for a trial.')
 }
 const entries=s=>s.split(/\r?\n/).filter(t=>t.startsWith('AMHERST Exit lens wild-'))
 const lens=entries(log).length?entries(log):entries(run)
 const records=[]
 if(entries(log).length&&entries(run).length)assert.deepEqual(entries(log),entries(run),'Lens reports disagree')
 if(lens.length){
  const low=rows.filter(v=>v.lift<2)
  assert.equal(lens.length,low.length,'Incomplete standing/driver lens checks')
  process.env.AMHERST_GRADE_INPUT=join(existsSync(app)?app:player+'.app','Contents/Resources/Data/StreamingAssets/Amherst/grading.bin')
  const {height}=await import('../../scripts/graded-height.mjs?app='+encodeURIComponent(player))
  for(const [j,v] of low.entries()){
   const [,id,x,z,y,target,fov,n]=lens[j].match(/^AMHERST Exit lens ([\w-]+) x=([-.\d]+) z=([-.\d]+) eye=([-.\d]+) target=([-.\d]+) fov=([.\d]+) obstacles=(\d+) clear=1$/)
   assert.equal(id,v.id)
   assert(+n>0&&Math.abs(+x-v.x)<.0001&&Math.abs(+z-v.z)<.0001&&Math.abs(+fov-v.fov)<.0001,'Unexpected lens position '+id)
   assert(Math.abs(+y-height(v.x,v.z)-v.lift)<.002&&Math.abs(+target-height(v.tx,v.tz)-v.aim)<.002,'Unexpected lens elevation '+id)
   records.push({id,checked:+n})
  }
 }
 return {path,player,records}
}
report.before=await capture(fixed.start,true)
if(!baseline)report.after=await capture(other,false)
// The school, lawn beyond the bus, and lamp stay in the same locations.
// Check registration against the actual scene without assuming pixel equality.
const anchors={
 'wild-arrival':[1570,390,1880,548],
 'wild-crossing':[176,389,546,521],
 'wild-west':[46,202,533,416],
 'wild-plan':[392,18,525,145],
 'wild-outside':[335,134,696,376]
}
function registration(p,q,[x0,y0,x1,y1]){
 let best={difference:Infinity}
 for(let dx=-2;dx<=2;dx++)for(let dy=-2;dy<=2;dy++){
  let cost=0,count=0
  for(let y=y0;y<y1;y+=2)for(let x=x0;x<x1;x+=2){
   const a=4*(x+W*y),b=a+4*(dx+W*dy)
   cost+=Math.abs(p[a]-q[b])+Math.abs(p[a+1]-q[b+1])+Math.abs(p[a+2]-q[b+2]);count+=3
  }
  const difference=numeric(cost/count)
  if(difference<best.difference)best={dx,dy,difference}
 }
 return best
}
const ctx=createCanvas(W,H).getContext('2d')
async function shot(id,source,before){
 const file=join(source.path,id+'.png')
 const buf=read(file),hash=sha(buf)
 if(before)assert.equal(hash,fixed.hashes[id],'Unexpected baseline image '+file)
 const img=await loadImage(buf)
 assert(img.width===W&&img.height===H,'Wrong PNG dimensions '+file)
 ctx.clearRect(0,0,W,H);ctx.drawImage(img,0,0)
 const raw=Buffer.from(ctx.getImageData(0,0,W,H).data)
 function sample(x0,y0,x1,y1,test){
  let n=0
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
   const k=(y*W+x)*4
   if(test(raw[k],raw[k+1],raw[k+2]))n++
  }
  return n
 }
 const stats={file,sha256:hash}
 if(id==='wild-return'){
  // Yellow panels in the old lane. The screen color count complements
  // exact face checks in check-legacy-bus.mjs on the player world.
  stats.busColor=sample(810,340,1284,556,(r,g,b)=>r>100&&r>g*1.15&&g>b*1.85&&b<88)
 }
 if(id==='wild-island'){
  // Inner SWALK 7386, excluding its edges and the travel lanes.
  stats.linkGreen=sample(965,436,1051,612,(r,g,b)=>g>r*.97&&g>b*1.24&&g-r<70)
 }
 if(id==='wild-plan'){
  stats.eastGreen=sample(1683,483,1707,568,(r,g,b)=>g>r*.97&&g>b*1.24&&g-r<70)
 }
 return {img,raw,stats}
}
function difference(left,right){
 let diff=0,pink=0,n=0
 for(let k=0;k<left.length;k+=4*17){
  diff+=Math.abs(left[k]-right[k])+Math.abs(left[k+1]-right[k+1])+Math.abs(left[k+2]-right[k+2])
  if(right[k]>214&&right[k+1]<42&&right[k+2]>213)pink++
  n++
 }
 assert(pink<6,'Inspect possible missing shader')
 return numeric(diff/(3*n))
}
async function pair(id,left,right){
 const page=createCanvas(W,(H+header)*2),g=page.getContext('2d')
 const label='Wildwood   /   '+keys.get(id),panels=[]
 for(const [j,src] of [left,right].entries()){
  const y=j*(H+header),player=(j?report.after:report.before).player
  g.fillStyle='#16262a';g.fillRect(0,y,W,header)
  g.fillStyle=j?'#a0efd1':'#fbd398';g.fillRect(0,y,11,header)
  g.textBaseline='middle';g.textAlign='left';g.font='bold 37px "Helvetica Neue", Arial, sans-serif'
  g.fillText(j?(mode?'TRIAL':'AFTER'):'BEFORE',38,y+header/2)
  g.fillStyle='#fcfdff';g.font='37px "Helvetica Neue", Arial, sans-serif'
  assert(g.measureText(label).width<1060)
  g.fillText(label,250,y+header/2)
  g.textAlign='right';g.fillStyle='#d2dedc';g.font='32px "Helvetica Neue", Arial, sans-serif'
  assert(g.measureText(player).width<534)
  g.fillText(player,W-34,y+header/2)
  g.drawImage(src.img,0,y+header)
  panels.push({y:y+header,player,source:src.stats.sha256})
 }
 const data=page.toBuffer('image/png')
 const proof=await loadImage(data)
 g.clearRect(0,0,W,page.height);g.drawImage(proof,0,0)
 for(const [j,src] of [left,right].entries()){
  assert(src.raw.equals(Buffer.from(g.getImageData(0,panels[j].y,W,H).data)),'Panel pixels changed '+id)
 }
 const file=id+'.png'
 write(join(out,file),data,{flag:'wx'})
 report.pairs.push({id,file,sha256:sha(data),panels})
}
if(!inspect)mkdirSync(out,{recursive:true})
for(const v of rows){
 const {id}=v
 const a=await shot(id,report.before,true)
 const view={camera:v,before:a.stats}
 if(!baseline){
  const b=await shot(id,report.after,false)
  if(keys.has(id))assert(!a.raw.equals(b.raw),'Identical before and after pixels in '+id+' — verify the revised capture')
  view.after=b.stats
  view.meanChannel=difference(a.raw,b.raw)
  if(anchors[id])view.context=registration(a.raw,b.raw,anchors[id])
  if(!inspect&&keys.has(id))await pair(id,a,b)
 }
 report.views.push(view)
}
assert.equal(report.pairs.length,baseline||inspect?0:keys.size)
const samples=report.views.filter(v=>Object.keys(v.before).length>2)
const context=report.views.filter(v=>v.context).map(v=>[v.camera.id,v.context])
if(!inspect)write(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'})
console.log(JSON.stringify({out,version:report.version,views:report.views.length,context,lenses:report.after?.records.length,
 samples:samples.map(v=>[v.camera.id,Object.values(v.before)[2],v.after&&Object.values(v.after)[2]]),
 pairs:report.pairs.map(p=>p.file)},null,2))

