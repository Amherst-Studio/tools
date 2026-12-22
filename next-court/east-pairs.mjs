// From the repo root: node scripts/next-court/east-pairs.mjs OUTPUT_DIR [east-final-east] [east-final-wing]
// The two native input folders live in output/. Primary and detail controls
// are the original Courtyard captures, taken with the identical lens rows.
// Write only new files and keep each entire frame at its original pixel size.
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import assert from 'node:assert/strict'
const [out,primary='east-final-east',detail='east-final-wing']=process.argv.slice(2)
assert(out,'Pass a fresh directory name for the three comparisons')
const views=[
 ['drive','east-from-drive','North driveway','east-detail.csv','crossing-before-detail',detail],
 ['steps','stair-3854','Rear steps','east-detail.csv','crossing-before-detail',detail],
 ['street','east-south','Street level','east-court.csv','crossing-before',primary]
]
const W=1920,H=1080,bar=81
const digest=data=>createHash('sha256').update(data).digest('hex')
const list=[]
for(const [file,frame,title,csv,before,after] of views){
 const row=readFileSync(new URL(csv,import.meta.url),'utf8').split(/\r?\n/).find(r=>r.startsWith(frame+','))
 assert(row,'Missing camera row '+frame)
 const text=title+'     /     497 East Pleasant Street'
 const can=createCanvas(W,(bar+H)*2),g=can.getContext('2d')
 const cards=[]
 for(const [j,folder] of [before,after].entries()){
  assert(/^[\w-]+$/.test(folder))
  const src=join('output',folder,frame+'.png')
  const run=readFileSync(join('output',folder,'run.txt'),'utf8')
  assert(run.includes('1920x1080'),'Check completion or size of '+folder)
  const player=readFileSync(join('output',folder,'game.log'),'utf8').match(/Mono path\[0\].+\/(Amherst [^/]+)\.app\//)?.[1]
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
  cards.push({src,player,sha256:digest(data),y:y+bar})
 }
 const name=file+'.png',dest=join(out,name)
 if(!existsSync(out))mkdirSync(out,{recursive:true})
 const encoded=can.toBuffer('image/png')
 writeFileSync(dest,encoded,{flag:'wx'})
 list.push({name,camera:row,sha256:digest(encoded),cards})
 console.log(dest,frame)
}
writeFileSync(join(out,'pairs.json'),JSON.stringify({width:W,height:H,header:bar,method:'Two native frames at 1:1 pixel size, labels placed outside image area.',pairs:list},null,2)+'\n',{flag:'wx'})
