// 2009 town building 4571. Compare the actual signed Ridgewalk control with
// a candidate captured by the same five GableTour files, without resampling.
// node scripts/field/east/compare.mjs --inspect --baseline
// node scripts/field/east/compare.mjs --inspect output/eastbank-trial
// node scripts/field/east/compare.mjs output/eastbank-pairs output/eastbank-release
import assert from 'node:assert/strict'
import {readFileSync as read,writeFileSync as write,existsSync,mkdirSync,readdirSync} from 'node:fs'
import {join,basename} from 'node:path'
import {createHash} from 'node:crypto'
import {createCanvas,loadImage} from '@napi-rs/canvas'
const [dest,folder,...rest]=process.argv.slice(2)
const inspect=dest==='--inspect',baseline=folder==='--baseline'
assert(!rest.length&&dest&&folder&&(!baseline||inspect),'Supply destination or --inspect followed by --baseline or capture prefix')
assert(inspect||!existsSync(dest),'Choose a fresh output folder')
const sha=buf=>createHash('sha256').update(buf).digest('hex')
const controls=JSON.parse(read(new URL('camera-controls.json',import.meta.url)))
const W=1920,H=1080,ctx=createCanvas(W,H).getContext('2d')

const sets=['views','extra','rear','distance','detail']
const inputs=sets.map(set=>baseline?controls[set].source:folder+'-'+set)
const keyed=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>['east-'+k,v]))
// Unchanged high-contrast background or adjacent lot. Exclude the three
// extreme closeups where the changed property fills the complete frame.
const anchors=keyed({
 inbound:[2,7,23,58],outbound:[5,10,24,68],street:[76,14,95,48],front:[79,12,96,39],
 arrival:[76,5,96,43],garage:[81,8,98,50],path:[1,7,26,46],bay:[76,34,97,68],
 drive:[78,6,97,61],roof:[73,12,95,37],plan:[84,19,97,85],walk:[2,19,22,55],
 175:[24,25,74,62],hoop:[43,13,59,71],rise:[49,19,85,56],ridge:[29,22,79,62],
 deck:[72,16,97,61],'deck-approach':[58,83,93,97],'deck-stairs':[1,5,11,32],
 'deck-flank':[68,8,93,51],'deck-plan':[2,30,21,83],back:[81,13,97,60],
 'outer-north':[8,17,25,61],'inner-north':[8,17,25,61],
 'outer-east':[9,21,28,74],'inner-east':[9,21,28,74],
 'loop-in-north':[9,13,27,65],'loop-out-north':[9,13,27,65],
 'loop-in-east':[8,19,25,69],'loop-out-east':[8,19,25,69]
})
// The surveyed shell now occupies the former left margin of east-front
// and the right margin of east-deck-approach. Check that these two exact
// windows change and register the fixed background in untouched trees
// or lawn. Keep all camera tolerances, counts and source apertures fixed.
const extension=keyed({front:[1,20,11,66],'deck-approach':[85,12,97,51]})
// The former background is mostly stationary forest. Use the new side
// wall inside each original window to measure occupied pixels explicitly.
const wall=keyed({front:[179,550,210,695],'deck-approach':[1646,202,1682,478]})
const names=keyed({
 street:'Approach from the loop',front:'View from the lawn',door:'The entrance axis',
 walk:'From the driveway to the steps',garage:'The garage sill',roof:'Roof lines and driveway',
 'deck-stairs':'Back steps','loop-out-north':'Beyond the 795 m transition'
})
// Visible-change samples in native pixel coordinates. Each threshold is
// [box, minimum mean RGB delta, minimum changed fraction]. Changing a pixel
// requires a mean per-channel absolute difference of at least 6/255. These
// detect stale renders, not proof of surveyed architectural detail.
const changes=keyed({
 inbound:[[736,434,1314,597],4,.15],outbound:[[666,410,1137,580],4,.15],
 street:[[413,327,1199,587],5,.16],front:[[572,388,1086,764],8,.27],
 arrival:[[122,290,927,747],7,.24],garage:[[579,396,1252,723],5,.23],
 path:[[799,321,1252,766],9,.34],door:[[710,281,1196,796],13,.49],
 steps:[[573,451,1449,906],9,.35],bay:[[170,205,867,744],5,.18],
 drive:[[781,474,1221,657],5,.16],roof:[[552,378,1248,712],5,.20],
 plan:[[509,527,1020,773],7,.20],sill:[[369,309,1481,695],5,.17],
 walk:[[583,328,1132,800],10,.32],deck:[[760,539,1119,744],7,.25],
 'deck-approach':[[709,490,1230,754],7,.29],'deck-stairs':[[754,372,1582,727],8,.26],
 'deck-flank':[[674,491,1092,737],7,.22],'deck-plan':[[788,406,1239,810],6,.20],
 back:[[1099,582,1446,788],6,.21],
 'inner-north':[[888,433,1147,596],3,.11],'outer-north':[[888,433,1147,596],3,.11],
 'inner-east':[[871,421,1012,544],3,.10],'outer-east':[[871,421,1012,544],3,.10],
 'loop-in-north':[[895,430,1123,602],3,.11],'loop-out-north':[[895,430,1123,602],5,.16],
 'loop-in-east':[[885,403,1021,557],3,.10],'loop-out-east':[[885,403,1021,557],5,.16]
})
// Existing references. The left third of the hoop view contains 4571, so
// only the backboard, pole and driveway at 175 are checked for stability.
const hold=keyed({
 175:[522,320,1370,673],hoop:[886,213,1119,760],rise:[796,331,1577,638],
 ridge:[456,216,1422,732],drive:[300,683,648,818]
})
function verifyLens(set,id,camera){
 const [x,z,X,Z,h,angle]=camera
 assert(camera.length===7&&camera.every(Number.isFinite)&&h>0&&angle>0&&angle<80,id)
 if(set==='distance'||set==='detail'){
    assert(X===705.4&&Z===-1016.6,id+' target')
    const d=Math.max(Math.abs(Math.floor(x/144)-4),Math.abs(Math.floor(z/144)+8))
    const r=Math.hypot(x-674,z+1075)
    if(set==='distance')assert(d===(id.includes('-outer-')?4:3)&&r<795,id+' cell crossing')
    else {
       const offset=id.endsWith('-east')?x-674-Math.sqrt(795**2-(z+1075)**2):
         -1075-z-Math.sqrt(795**2-(x-674)**2)
       const dir=id.includes('-out-')?1:-1
       assert(d>3&&(r-795)*dir>0&&Math.abs(offset-.1*dir)<.00001,id+' loop switch')
    }
    return {cellDistance:d,loopDistance:+r.toFixed(5)}
 }
 if(h>4)return {type:'raised'}
 // Parked 46 at the west edge of driveway 1078. A padded 2.10 x 4.98 m
 // footprint avoids near-plane obstructions for the low first-person shots.
 const dx=x-696.64617857,dz=z+1025.92619924,c=Math.cos(.24958777),s=Math.sin(.24958777)
 const m=Math.hypot(Math.max(0,Math.abs(dx*c+dz*s)-1.05),Math.max(0,Math.abs(dz*c-dx*s)-2.49))
 assert(m>.5,id+' intersects parked vehicle')
 return {carMargin:+m.toFixed(3)}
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
 if(!baseline)assert.notEqual(after.name,before.name,'Ridgewalk is the original player')
 if(!inspect||folder.endsWith('-release'))assert.equal(after.name,'Amherst Eastbank','Use the final player for published comparisons')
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
   const check={id,row,camera:verifyLens(set,id,row.split(',').slice(1).map(Number)),original:a.hash,updated:baseline?null:b.hash}
   if(anchors[id])check.registration=registration(id,a.data,b.data)
   if(extension[id]){
     const box=extension[id].map((p,k)=>Math.round(p*(k%2?10.8:19.2)))
     const d=delta(a.data,b.data,box)
     const corner=delta(a.data,b.data,wall[id])
     check.extent={id,box,...d,wall:wall[id],corner,ok:baseline?d.mean===0:
       d.mean>=8&&corner.mean>=18&&corner.fraction>=.80}
   }
   if(changes[id]){
     const [box,min,coverage]=changes[id],d=delta(a.data,b.data,box)
     check.region={id,box,min,coverage,...d,ok:baseline?d.mean===0:d.mean>=min&&d.fraction>=coverage}
   }
   if(hold[id]){
     const box=hold[id],d=delta(a.data,b.data,box)
     check.adjacent={id,box,...d,ok:d.mean<3&&d.fraction<.07}
   }
   if(names[id]&&!baseline){
      assert(!a.data.equals(b.data),'Identical view '+id)
      if(!inspect)await compare(id,a,b,before,after)
   }
   checks.push(check)
 }
 report.sets.push({set,before,after,csv:record.sha,checks})
}
const shots=report.sets.flatMap(s=>s.checks)
const anchored=shots.filter(q=>q.registration)
const changesSeen=shots.map(q=>q.region).filter(Boolean),neighbors=shots.map(q=>q.adjacent).filter(Boolean)
assert.equal(shots.length,33)
assert.equal(anchored.length,30)
assert.equal(changesSeen.length,29)
assert.equal(neighbors.length,5)
const extent=shots.map(q=>q.extent).filter(Boolean)
assert.equal(extent.length,2)
const failures=[...changesSeen,...neighbors,...extent].filter(q=>!q.ok)
const summary={
 dest,player:report.sets[0].after.name,views:shots.length,anchors:anchored.length,
 maxMAE:Math.max(...anchored.map(q=>q.registration.mean)),
 extent:extent.map(q=>[q.id,q.mean,q.fraction,q.corner]),
 regions:changesSeen.map(q=>[q.id,q.mean,q.fraction]),
 neighbors:neighbors.map(q=>[q.id,q.mean,q.fraction]),
 failures,panels:pages.map(p=>p.file)
}
console.log(JSON.stringify(summary,null,2))
assert(!failures.length,'Missing visible change or drift in protected neighboring property')
if(!inspect){
 mkdirSync(dest)
 for(const {file,png} of pages)write(join(dest,file),png,{flag:'wx'})
 write(join(dest,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'})
}

