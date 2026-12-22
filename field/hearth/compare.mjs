// Rendered-image checks for Cherry Lane. All input folders are read-only.
// node scripts/field/hearth/compare.mjs --inspect --baseline
// node scripts/field/hearth/compare.mjs --inspect output/hearth-trial
// node scripts/field/hearth/compare.mjs output/hearth-pairs output/hearth-final
// A prefix expands to -views, -extra and -home. To check one set, pass
// its exact -views folder. Two/three explicit folders work in that order.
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

const sets=['views','extra','home']
const inputs=baseline?sets.map(s=>controls[s].source):
 extra||existsSync(join(folder,'run.txt'))?[folder,extra,homes].filter(Boolean):sets.map(s=>folder+'-'+s)
const names={
 'porch-driver':'From the road',
 'porch-path':'Front steps',
 'porch-wall':'Driveway return',
 'porch-plan':'Walk and planting beds',
 'porch-back':'Backyard',
 'porch-east-lot':'East of 175',
 'lot-bay':'North side of the loop'
}
// Registration stays separate from intentional image changes. Rectangles in
// percent cover high-contrast parts of the surroundings, roofs and road.
const anchors={"porch-driver":[1,8,19,59],
 "porch-loop":[38,5,64,46],
 "porch-street":[9,19,31,55],
 "porch-apron":[3,2,21,35],
 "porch-front":[4,9,20,52],
 "porch-path":[47,0.4,66,7],
 "porch-past":[75,19,94,61],
 "porch-west":[77,10,94,64],
 "porch-back":[78,22,98,49],
 "porch-east-lot":[79,4,98,60],
 "porch-west-lot":[74,6,94,40],
 "porch-gallery":[56,5,69,30],
 "porch-eaves":[11,3,23,28],
 "porch-sill":[4,72,42,95],
 "porch-wall":[3,81,26,95],
 "porch-walk":[60,10,89,46],
 "porch-plan":[2,8,13,40],
 "lot-rise":[3,18,24,56],
 "lot-corner":[20,12,39,56],
 "lot-bay":[7,2,30,30],
 "lot-north":[2,10,22,51],
 "lot-west":[7,13,31,48],
 "lot-slope":[76,4,96,60],
 "garage":[2,4,24,45],
 "gutter":[6,13,13,52],
 "drive":[3,15,18,48],
 "roof":[8,4,41,28],
 "far":[44,1,69,53],
 "side":[3,5,34,53],
 "sash-roof":[2,1,17,29],
 "gable-end":[1,20,8,70],
 "sill":[2,7,12,56],
 "trim-rake":[43,4,70,25],
 "west-infill":[2,0.5,20,11],
 "east-infill":[76,44,93,76],
 "soffit":[27,18,74,35],
 "sidewalk":[4,8,30,36],
 "porch-door":[70,10,77,58]}
const paired={"driver":"porch-driver","porch":"porch-front","west":"porch-west","deck":"porch-back","track":"porch-past","street":"porch-street","trim":"porch-eaves","sill-apron":"porch-sill"}
for(const [id,other] of Object.entries(paired))anchors[id]=anchors[other]

// Visible panes projected from the original glass quads with the fixed
// camera and terrain, checked in native Lookout frames. Sample the middle
// 70% to avoid exterior trim. A visible difference is not a realism score.
const glass={
 "porch-eaves":[175,[377,703,219,278],[961,703,234,278],[1546,703,248,278]],
 "porch-east-lot":[183,[863,419,53,59],[445,423,53,58],[722,421,53,58],[583,422,52,58]],
 "porch-west-lot":[167,[853,506,35,43],[855,402,34,38],[960,517,28,39],[960,422,27,35]],
 "lot-rise":[190,[1251,404,51,56],[1401,397,55,59]],
 "lot-corner":[182,[1500,480,50,49],[1376,482,47,48]],
 "lot-bay":[174,[1401,414,58,63],[1539,414,41,62]],
 "lot-north":[168,[1037,565,27,31],[1037,509,27,31]],
 "lot-west":[156,[985,432,36,39],[1077,433,35,40],[1168,433,35,39],[1259,433,35,39]],
 "lot-slope":[161,[986,500,45,50],[997,380,44,48]]
}
function delta(a,b,[l,t,r,h]){
 let sum=0,n=0,changed=0
 for(let y=t;y<h;y++)for(let x=l;x<r;x++){
   const j=4*(W*y+x)
   const d=(Math.abs(a[j]-b[j])+Math.abs(a[j+1]-b[j+1])+Math.abs(a[j+2]-b[j+2]))/3
   sum+=d
   if(d>=6)changed++
   n++
 }
 return {mean:+(sum/n).toFixed(4),fraction:+(changed/n).toFixed(5)}
}
function glazing(id,a,b){
 const [address,...rects]=glass[id]
 const tests=rects.map(([x,y,w,h])=>{
   const box=[x-.35*w,y-.35*h,x+.35*w,y+.35*h].map(Math.round)
   const {mean,fraction}=delta(a,b,box)
   return {box,mean,fraction,changed:mean>=3&&fraction>=.16}
 })
 const n=tests.filter(q=>q.changed).length
 return {address,tests,n,ok:baseline?tests.every(t=>!t.mean):n>=2}
}
// Measurements from the old view. These only require a change within
// the indicated surface. Fit, slopes and clearances need geometry tests.
const probes={
 'porch-door':['entry',738,290,1170,763],
 'porch-eaves':['siding',1201,630,1297,792],
 'porch-wall':['stone',769,563,1044,704],
 'porch-plan':['walk',454,632,1151,713],
 'porch-sill':['seal',311,526,1544,644]
}
function patch(id,a,b){
 const [label,...box]=probes[id],{mean,fraction}=delta(a,b,box)
 return {label,box,mean,fraction,ok:baseline?mean===0:mean>=1&&fraction>=.025}
}
// Diagnostic for fascia occlusion in the straight-on approach. Returns
// vertical margins of the centered light lettering on the dark plaque.
// An unreadable or moved plaque still merits human review.
function digits(a){
 const g=(x,y)=>a[(y*W+x)*4+1]
 const rows=[]
 for(let y=238;y<285;y++){
   const bg=(g(929,y)+g(991,y))/2
   if(bg>76){if(rows.length>=7)break;rows.length=0;continue}
   let white=0
   for(let x=939;x<=981;x++)if(g(x,y)>bg+56)white++
   rows.push([y,white])
 }
 const writing=rows.filter(([,n])=>n>=3)
 if(!writing.length)return null
 const top=writing[0][0]-rows[0][0],bottom=rows.at(-1)[0]-writing.at(-1)[0]
 return {top,bottom,rows:writing.length,clear:top>=2&&bottom>=2}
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
    const title='Cherry Lane   /   '+names[id],n=p.measureText(title).width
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
 if(!baseline)assert.notEqual(after.name,before.name,'Lookout is the original player')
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
   check.registration=registration(id,a.data,b.data)
   if(glass[id])check.glass=glazing(id,a.data,b.data)
   if(probes[id])check.surface=patch(id,a.data,b.data)
   if(id==='porch-path')check.plaque={before:digits(a.data),after:baseline?null:digits(b.data)}
   if(names[id]&&!baseline){
      assert(!a.data.equals(b.data),'Identical view '+id)
      if(!inspect)await compare(id,a,b,before,after)
   }
   checks.push(check)
 }
 report.sets.push({set,before,after,csv:record.sha,checks})
}
const shots=report.sets.flatMap(s=>s.checks)
const panes=shots.filter(s=>s.glass).map(s=>s.glass)
const surfaces=shots.filter(s=>s.surface).map(s=>s.surface)
assert.equal(shots.length,[15,24,46][inputs.length-1])
assert.equal(new Set(panes.map(p=>p.address)).size,inputs.length===1?3:9)
assert.equal(surfaces.length,inputs.length===1?3:5)
const failures=[...panes,...surfaces].filter(q=>!q.ok)
const summary={
 dest,player:report.sets[0].after.name,views:shots.length,
 maxMAE:Math.max(...shots.map(q=>q.registration.mean)),
 glass:panes.map(q=>[q.address,q.n,q.tests.length]),
 surfaces:surfaces.map(q=>[q.label,q.mean,q.fraction]),
 plaque:shots.find(s=>s.plaque).plaque,failures,panels:pages.map(p=>p.file)
}
console.log(JSON.stringify(summary,null,2))
assert(!failures.length,'Expected rendered changes missing, inspect the failed apertures above')
if(!inspect){
 mkdirSync(dest)
 for(const {file,png} of pages)write(join(dest,file),png,{flag:'wx'})
 write(join(dest,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'})
}

