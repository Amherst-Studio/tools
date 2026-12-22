// Use the project root. The controls were captured by Amherst Wildwood.
// node scripts/field/compare.mjs --inspect --baseline
// node scripts/field/compare.mjs --inspect output/<field> output/<posts> output/<extras> output/<bikes>
// Replace --inspect with a fresh output folder to export labeled pairs.
// Each supplied folder must cover a full CSV. A subset of CSVs is allowed.
import {readFileSync as read,writeFileSync as write,mkdirSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {createCanvas,loadImage} from '@napi-rs/canvas'

const [out,...dirs]=process.argv.slice(2),inspect=out==='--inspect'
const baseline=dirs.length===1&&dirs[0]==='--baseline'
assert(out&&dirs.length&&(!baseline||inspect),'Use --inspect --baseline or supply one or more revised capture folders')
assert(inspect||!existsSync(out),'Choose a fresh output folder')
const W=1920,H=1080,B=88
const hash=data=>createHash('sha256').update(data).digest('hex')
const groups=JSON.parse(read(new URL('controls.json',import.meta.url)))
const canvas=createCanvas(W,H).getContext('2d')
const report={size:[W,H],control:'Amherst Wildwood',groups:[],views:[],pairs:[]}
// Stable patches in percent of the 1080p picture. Identify camera drift from
// the surrounding buildings, trees and lot features, not the moved equipment.
const anchors={
 'field-inbound':[42,37,55,50], 'field-west-sign':[13,51,30,65],
 'field-outbound':[23,24,39,50], 'field-east-sign':[12,35,31,55],
 'field-crossing':[25,33,51,47], 'field-reverse':[66,16,85,42],
 'field-maple':[17,24,47,47], 'field-seam':[44,15,72,39],
 'field-hall':[40,18,66,42], 'field-branch':[38,25,61,48],
 // On field-landing the old [6,25,27,40] patch included the new lawn and
 // shrub. Keep the window size. Frame the roof corner and far lot instead.
 'field-wing':[4,16,34,59], 'field-landing':[6,10,27,25],
 'field-light':[4,61,23,80], 'field-plan':[3,5,15,34],
 'field-fork':[58,4,89,45],
 'field-southbound':[42,37,55,52], 'field-northbound':[19,20,37,49],
 'field-posts':[41,41,53,54], 'field-new-sign':[10,37,30,61],
 'field-east-face':[16,28,32,54], 'field-west-edge':[78,11,95,45],
 'field-shrubs':[15,11,41,46], 'field-fork-shrub':[28,22,48,41],
 'field-entry':[18,67,54,91], 'field-entry-left':[8,44,22,73],
 'field-entry-right':[77,26,94,64], 'bike-pad':[39,21,60,35],
 'bike-row':[26,18,54,41], 'bike-link':[25,32,54,50],
 'bike-return':[4,35,31,52], 'bike-lawn':[2,18,27,49],
 'bike-plan':[24,7,46,46]
}
// High-visibility sign color in fixed screen regions. Count samples only.
// This is not a measurement of distance, legibility or unobstructed area.
const samples={
 'field-posts':{former:[64,19,81,48],proposed:[16,19,37,48]},
 'field-new-sign':{proposed:[36,15,64,57]},
 'field-southbound':{former:[82,25,93,43],proposed:[53,22,71,46]},
 'field-northbound':{east:[65,30,79,48]},
 'field-east-face':{east:[42,20,58,52]}
}
const labels={
 'field-southbound':'Approaching the crossing', 'field-posts':'West crossing sign',
 'field-crossing':'Crossing toward the school', 'field-seam':'Path to the bicycle racks',
 'field-branch':'West classroom walk', 'field-wing':'Walk beside the classroom',
 'field-light':'Service lot lighting', 'field-shrubs':'West planting beds',
 'field-entry':'School entrance', 'bike-link':'Connection to the entrance'
}
function player(dir){
 const log=read(join(dir,'game.log'),'utf8'),run=read(join(dir,'run.txt'),'utf8')
 const name=log.match(/^Mono path\[0\] = '.*\/(Amherst [^/]+)\.app\/Contents\/Resources\/Data\/Managed'/m)?.[1]
 assert(name&&/AMHERST device .* Metal 1920x1080 offscreen=True/.test(run),'Missing native 1080p record for '+dir)
 assert(!/AMHERST failed|Exception:|Shader error:|ERROR: Shader/i.test(log),'Player error in '+dir)
 return name
}
function currentRows(group){
 const csv=group.name==='bikes'?read('scripts/wildwood/bikes.csv'):read(new URL(group.name+'.csv',import.meta.url))
 assert.equal(hash(csv),group.csv,'Changed camera manifest '+group.name)
 const rows=csv.toString().trim().split(/\r?\n/).map(row=>{
   const [id,...p]=row.split(',')
   assert(p.length===7&&p.every(x=>Number.isFinite(+x))&&anchors[id],'Incomplete camera '+row)
   return {id,pose:p.map(Number)}
 })
 assert.deepEqual(rows.map(r=>r.id),Object.keys(group.hashes))
 return rows
}
const px=([x,y,a,b])=>[x*W/100,y*H/100,a*W/100,b*H/100].map(Math.round)
function colors(data,r){
 const [l,t,x1,y1]=px(r)
 let n=0
 for(let y=t;y<y1;y++)for(let x=l;x<x1;x++){
   const i=4*(y*W+x),R=data[i],G=data[i+1],B=data[i+2]
   if(G>108&&R>.846*G&&R<.944*G&&B<.49*G)n++
 }
 return n
}
async function picture(dir,id,expected){
 const file=join(dir,id+'.png'),png=read(file),sha256=hash(png)
 if(expected)assert.equal(sha256,expected,'The original control changed in '+file)
 assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a')
 const image=await loadImage(png)
 assert.deepEqual([image.width,image.height],[W,H],file)
 canvas.clearRect(0,0,W,H);canvas.drawImage(image,0,0)
 const rgba=Buffer.from(canvas.getImageData(0,0,W,H).data)
 const signColor=samples[id]&&Object.fromEntries(Object.entries(samples[id]).map(([key,r])=>[key,colors(rgba,r)]))
 return {rgba,image,proof:{file,sha256,signColor}}
}
function registration(id,a,b){
 const region=px(anchors[id]),[x0,y0,x1,y1]=region
 let best={mean:Infinity}
 for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++){
   let total=0,count=0
   for(let y=y0;y<y1;y+=3)for(let x=x0;x<x1;x+=3){
     const i=4*(y*W+x),j=i+4*(dy*W+dx)
     total+=Math.abs(a[i]-b[j])+Math.abs(a[i+1]-b[j+1])+Math.abs(a[i+2]-b[j+2]);count+=3
   }
   if(total/count<best.mean)best={dx,dy,mean:total/count}
 }
 assert(best.dx===0&&best.dy===0&&best.mean<8,'Review camera or changed background '+id+' '+JSON.stringify(best))
 return {...best,mean:+best.mean.toFixed(4),region}
}
async function pair(id,before,after){
 const page=createCanvas(W,(H+B)*2),ctx=page.getContext('2d'),panels=[before,after]
 for(const [i,p] of panels.entries()){
   const y=i*(H+B),name=i?report.revised:report.control
   ctx.fillStyle='#12232a';ctx.fillRect(0,y,W,B)
   ctx.fillStyle=i?'#a6ebd0':'#ffd494';ctx.fillRect(0,y,11,B)
   ctx.textBaseline='middle';ctx.textAlign='left';ctx.font='bold 36px "Helvetica Neue", Arial, sans-serif'
   ctx.fillText(i?'AFTER':'BEFORE',35,y+44)
   ctx.fillStyle='#fcfdff';ctx.font='36px "Helvetica Neue", Arial, sans-serif'
   const label='Wildwood   /   '+labels[id]
   const width=ctx.measureText(label).width
   ctx.fillText(label,236,y+44)
   ctx.textAlign='right';ctx.fillStyle='#d4e2e2';ctx.font='32px "Helvetica Neue", Arial, sans-serif'
   assert(width+ctx.measureText(name).width<W-310)
   ctx.fillText(name,W-36,y+44)
   ctx.drawImage(p.image,0,y+B)
 }
 const data=page.toBuffer('image/png')
 ctx.clearRect(0,0,W,page.height);ctx.drawImage(await loadImage(data),0,0)
 for(const [i,p] of panels.entries())
   assert(p.rgba.equals(Buffer.from(ctx.getImageData(0,i*(H+B)+B,W,H).data)),'Changed panel pixels '+id)
 const file=id+'.png'
 if(!inspect)write(join(out,file),data,{flag:'wx'})
 report.pairs.push({file,sha256:hash(data),rows:[B,H+2*B]})
}
const selected=new Map()
if(baseline)for(const g of groups)selected.set(g,null)
else for(const dir of dirs){
 const matches=groups.filter(g=>existsSync(join(dir,Object.keys(g.hashes)[0]+'.png')))
 assert.equal(matches.length,1,'Supply one complete camera set per directory, see '+dir)
 const [g]=matches
 assert(!selected.has(g),'Repeated camera set '+g.name)
 const app=player(dir)
 assert.notEqual(app,report.control,'Revised player must differ from Wildwood')
 if(report.revised)assert.equal(app,report.revised,'Mixed revised player names')
 report.revised=app
 selected.set(g,dir)
}
if(!inspect)mkdirSync(out)
for(const [group,dir] of selected){
 assert.equal(player(group.dir),report.control)
 report.groups.push(group.name)
 for(const row of currentRows(group)){
   const {id}=row,a=await picture(group.dir,id,group.hashes[id])
   const b=baseline?a:await picture(dir,id)
   const alignment=registration(id,a.rgba,b.rgba)
   const result={...row,before:a.proof,alignment}
   if(!baseline){
     result.after=b.proof
     result.identical=a.rgba.equals(b.rgba)
     if(labels[id]&&!result.identical)await pair(id,a,b)
   }
   report.views.push(result)
 }
}
if(!inspect)write(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'})
console.log(JSON.stringify({out,groups:report.groups,views:report.views.length,app:report.revised||report.control,
 registered:report.views.length,maxBackgroundDifference:Math.max(...report.views.map(v=>v.alignment.mean)),
 identical:report.views.filter(v=>v.identical).map(v=>v.id),
 signSamples:report.views.filter(v=>samples[v.id]).map(v=>[v.id,v.before.signColor,v.after?.signColor]),
 pairs:report.pairs.map(p=>p.file)},null,2))
