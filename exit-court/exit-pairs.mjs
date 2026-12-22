// From the repo root, output folder is new. Example:
// node scripts/exit-court/exit-pairs.mjs NEW_DIRECTORY output/exit-trial
// Native pixels remain 1:1. Labels are outside the comparison panels.
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import assert from 'node:assert/strict'
const [out,after,before='output/exit-before']=process.argv.slice(2)
assert(out&&after,'Pass a fresh output directory followed by the revised exit.csv capture folder')
assert.notEqual(before,after)
const views=[
 ['exit-north','Through the south lot'],
 ['parking-slip','Driveway entrance'],
 ['exit-plan','Parking and paths']
]
const W=1920,H=1080,bar=81
const csv=readFileSync(new URL('exit.csv',import.meta.url),'utf8').trim().split(/\r?\n/)
const digest=data=>createHash('sha256').update(data).digest('hex')
const list=[]
assert(!existsSync(join(out,'pairs.json')))
for(const [name] of views)assert(!existsSync(join(out,name+'.png')),name+' already present')
for(const [frame,title] of views){
 const row=csv.find(r=>r.startsWith(frame+','))
 assert(row,'Missing camera '+frame)
 const text=title+'     /     497 East Pleasant Street'
 const can=createCanvas(W,(bar+H)*2),g=can.getContext('2d')
 const cards=[],raw=[]
 for(const [j,folder] of [before,after].entries()){
  const src=join(folder,frame+'.png')
  const run=readFileSync(join(folder,'run.txt'),'utf8')
  assert(run.includes('1920x1080'),'Check completion or size of '+folder)
  if(j){
   const lens=run.split(/\r?\n/).find(r=>r.startsWith('AMHERST Exit lens '+frame+' '))
   assert(lens&&lens.endsWith('clear=1'),'No clearance evidence for '+frame)
   const [x,z,,,,fov]=row.split(',').slice(1).map(Number)
   const expected=lens.match(/ x=([-.\d]+) z=([-.\d]+).* fov=([.\d]+) /)
   assert(expected&&Math.abs(+expected[1]-x)<.0001&&Math.abs(+expected[2]-z)<.0001&&Math.abs(+expected[3]-fov)<.0001,'Camera moved '+frame)
  }
  const player=readFileSync(join(folder,'game.log'),'utf8').match(/Mono path\[0\].+\/(Amherst [^/]+)\.app\//)?.[1]
  assert(player,'Missing native player name '+folder)
  const data=readFileSync(src),img=await loadImage(data)
  assert(img.width===W&&img.height===H,src)
  const y=j*(bar+H)
  g.fillStyle='#172529';g.fillRect(0,y,W,bar)
  g.fillStyle=j?'#95e5c2':'#f6cf93';g.fillRect(0,y,11,bar)
  g.textBaseline='middle';g.textAlign='left';g.font='bold 36px "Helvetica Neue", Arial, sans-serif'
  g.fillText(j?'AFTER':'BEFORE',38,y+bar*.5)
  g.font='36px "Helvetica Neue", Arial, sans-serif';g.fillStyle='#ffffff'
  g.fillText(text,260,y+bar*.5)
  assert(g.measureText(text).width<1150,title)
  g.textAlign='right';g.fillStyle='#c4d3d2';g.font='31px "Helvetica Neue", Arial, sans-serif'
  g.fillText(player,W-35,y+bar*.5)
  g.drawImage(img,0,y+bar)
  const ref=createCanvas(W,H).getContext('2d')
  ref.drawImage(img,0,0)
  raw.push(Buffer.from(ref.getImageData(0,0,W,H).data))
  cards.push({src,player,sha256:digest(data),y:y+bar})
 }
 const name=frame+'.png',dest=join(out,name)
 if(!existsSync(out))mkdirSync(out,{recursive:true})
 const encoded=can.toBuffer('image/png')
 const decoded=createCanvas(W,(bar+H)*2).getContext('2d')
 decoded.drawImage(await loadImage(encoded),0,0)
 for(const [j,card] of cards.entries()){
   assert(raw[j].equals(Buffer.from(decoded.getImageData(0,card.y,W,H).data)),'Comparison pixels changed '+card.src)
 }
 writeFileSync(dest,encoded,{flag:'wx'})
 list.push({name,camera:row,sha256:digest(encoded),cards})
 console.log(dest,'verified both 1920x1080 panels')
}
writeFileSync(join(out,'pairs.json'),JSON.stringify({width:W,height:H,header:bar,method:'Complete native pixels at 1:1, verified after PNG decoding. Labels outside the image areas.',pairs:list},null,2)+'\n',{flag:'wx'})
