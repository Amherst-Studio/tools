// Independent before/after native player comparison (TOA09 4623).
// node scripts/field/ridge/compare.mjs --inspect --baseline
// node scripts/field/ridge/compare.mjs --inspect output/ridge-trial
// node scripts/field/ridge/compare.mjs output/ridge-pairs output/ridge-verified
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

const sets=['views','extra','distance','detail','rear']
const inputs=sets.map(set=>baseline?controls[set].source:folder+'-'+set)
const keyed=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>['ridge-'+k,v]))
// Unchanged frame margins sampled as percentages, in left, top, right, bottom
// order. No background reference when the new building fills the entire view.
const anchors=keyed({
 southbound:[73,9,97,49],northbound:[9,6,31,55],street:[64,91,97,98],
 front:[3,17,10,69],drive:[2,22,15,63],turn:[76,11,97,37],walk:[75,2,98,32],
 bay:[2,33,15,56],side:[48,18,94,47],back:[58,81,96,98],
 overhead:[93,7,98,94],roof:[78,13,97,33],deck:[57,70,75,80],axis:[72,65,90,88],
 'south-lot':[84,15,98,70],'north-lot':[44,70,83,96],across:[5,2,25,76],
 'outer-west':[8,7,26,36],'inner-west':[8,7,26,36],
 'outer-north':[7,8,23,34],'inner-north':[7,8,23,34],
 dormers:[70,28,95,86],flank:[19,16,37,79],extension:[40,76,98,98],
 'rear-steps':[42,81,98,98],massing:[8,4,33,25]
})
const names=keyed({
 drive:'Driveway approach',walk:'Following the front path',door:'The recessed entrance',
 front:'View from the lawn',extension:'Rear elevation',massing:'Roof and deck',
 'outer-west':'West view at the distant level of detail','7761-up':'Back steps from the garden'
})
// Original background checks on 4 rear cameras looked straight into the
// old branch at 501.846,-1341.101. Preserve those exact windows as removal
// checks. Use stationary lawn texture for their camera registration. The deck
// has two separate lawn witnesses on opposite sides of the old tree shadow.
const priorTree=keyed({
 back:[4,5,18,45],deck:[39,12,51,56],extension:[4,8,22,76],'rear-steps':[1,5,12,54]
})
// The measured and inferred faces in plan.json are projected into these regions.
// Test for visible differences from Hearth, not authenticity or walkability.
// Each value is [region, minimum mean RGB difference, minimum changed fraction].
// A changed pixel has a mean absolute RGB difference of at least 6/255.
const changes=keyed({
 street:[[690,228,1485,694],7,.21],front:[[695,350,1500,700],9,.30],
 drive:[[744,565,968,732],9,.36],garage:[[484,358,1440,822],4,.20],
 turn:[[699,359,913,657],9,.36],walk:[[650,180,1090,635],9,.35],
 door:[[650,195,1510,870],12,.45],bay:[[931,414,1550,750],8,.28],
 toe:[[586,245,1367,825],10,.38],axis:[[600,171,1090,609],8,.35],
 roof:[[664,330,1340,685],6,.20],extension:[[615,325,1453,735],8,.28],
 massing:[[500,360,1254,693],7,.24],
 'outer-west':[[731,357,1145,680],4,.15],'inner-west':[[731,357,1145,680],4,.15],
 'outer-north':[[758,358,1156,696],4,.15],'inner-north':[[758,358,1156,696],4,.15],
 '7761-up':[[540,300,1380,875],10,.35],'7761-down':[[590,357,1408,865],10,.35],
 '7764-up':[[540,300,1380,875],10,.35],'7764-down':[[590,357,1408,865],10,.35],
 'deck-level':[[590,357,1408,900],10,.35]
})
// Three independent neighboring houses should have matching walls and trim.
const hold=keyed({'south-lot':[371,348,1451,655],'north-lot':[398,367,1540,683],across:[820,351,1332,590]})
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
function registration(id,a,b,window=anchors[id]){
 const box=window.map((p,k)=>Math.round(p*(k%2?10.8:19.2)))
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
 if(!baseline)assert.notEqual(after.name,before.name,'Hearth is the original player')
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
   if(anchors[id])check.registration=registration(id,a.data,b.data)
   if(id==='ridge-deck')check.secondRegistration=registration(id,a.data,b.data,[76,84,98,98])
   if(priorTree[id]){
     const box=priorTree[id].map((v,i)=>Math.round(v*(i%2?10.8:19.2)))
     const d=delta(a.data,b.data,box)
     check.foliage={id,box,...d,ok:baseline?d.mean===0:d.mean>=12&&d.fraction>=.35}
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
assert.equal(shots.length,35)
assert.equal(anchored.length,26)
assert.equal(changesSeen.length,22)
assert.equal(neighbors.length,3)
const tree=shots.map(s=>s.foliage).filter(Boolean)
assert.equal(tree.length,4)
const failures=[...changesSeen,...neighbors,...tree].filter(q=>!q.ok)
const summary={
 dest,player:report.sets[0].after.name,views:shots.length,anchors:anchored.length,
 maxMAE:Math.max(...anchored.flatMap(q=>[q.registration.mean,q.secondRegistration?.mean||0])),
 foliage:tree.map(q=>[q.id,q.mean,q.fraction]),
 regions:changesSeen.map(q=>[q.id,q.mean,q.fraction]),
 neighbors:neighbors.map(q=>[q.id,q.mean,q.fraction]),
 failures,panels:pages.map(p=>p.file)
}
console.log(JSON.stringify(summary,null,2))
assert(!failures.length,'Missing visible change or adjacent facade drift')
if(!inspect){
 mkdirSync(dest)
 for(const {file,png} of pages)write(join(dest,file),png,{flag:'wx'})
 write(join(dest,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'})
}


