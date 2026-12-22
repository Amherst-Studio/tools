// Run in project root. No screenshots or trace data are modified.
// node scripts/field/porch/check-near.mjs walk home views eastwalk
import {readdirSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {createCanvas,loadImage} from '@napi-rs/canvas'
const reference={walk:'hearth-verified-walk',home:'hearth-verified-home',views:'hearth-verified-views',eastwalk:'eastbank-release-walk'}
const digest=b=>createHash('sha256').update(b).digest('hex')
const read=p=>readFileSync(p,'utf8')
const list=p=>readdirSync(p).filter(k=>k.endsWith('.png')).sort()
const w=1920,h=1080,ctx=createCanvas(w,h).getContext('2d')
const area=w*h
async function pixels(p){
 const img=await loadImage(p)
 assert(img.width===w&&img.height===h,p)
 ctx.clearRect(0,0,w,h);ctx.drawImage(img,0,0)
 return ctx.getImageData(0,0,w,h).data
}
async function compare(a,b,file){
 const old=await pixels(a+'/'+file),now=await pixels(b+'/'+file)
 const same=Buffer.from(old.buffer).equals(Buffer.from(now.buffer))
 if(same)return {file,same,mae:0,centerMAE:0,fraction20:0,centerFraction20:0}
 let sad=0,center=0,over=0,co=0,max=0
 const bins=new Int32Array(24*15)
 for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
  const r=Math.abs(old[i]-now[i]),g=Math.abs(old[i+1]-now[i+1]),b=Math.abs(old[i+2]-now[i+2])
  const v=r+g+b,c=x>=480&&x<1440&&y>=270&&y<810,edge=Math.max(r,g,b)
  sad+=v;max=Math.max(max,edge);if(c)center+=v
  if(edge>20){over++;if(c)co++;bins[Math.floor(x/80)+24*Math.floor(y/72)]++}
 }
 const count=Math.max(...bins),cell=bins.indexOf(count)
 return {file,same,mae:sad/(area*3),centerMAE:center*4/(area*3),fraction20:over/area,centerFraction20:co*4/area,max,
  hot:[cell%24*80,Math.floor(cell/24)*72,count]}
}
// Four original Hearth comparisons include the deliberately rebuilt house
// next to 175. Approval covers only the exact 8 reviewed PNGs.
const reviewed=JSON.parse(readFileSync(new URL('./review.json',import.meta.url)))
const checks=process.argv.slice(2)
assert(checks.length,'Specify walk home views eastwalk')
for(const key of checks){
 const a='output/'+reference[key],b='output/porchlight-release-'+key
 assert(reference[key])
 for(const path of [a,b]){
  const log=read(path+'/game.log')
  assert(log.includes(' Metal 1920x1080 offscreen=True')&&!/Shader error:|ERROR: Shader|Exception:|AMHERST failed|Unhandled Exception|AMHERST FilteredPaint fallback/.test(log),path)
 }
 let files=list(a)
 assert.deepEqual(files,list(b))
 if(key.endsWith('walk')){
  const tag=key==='walk'?'hearth':'east',csv='/'+tag+'-walk.csv'
  const report=JSON.parse(execFileSync('python3',['-B','scripts/field/'+tag+'/encode.py',b,'--trace-only','--verify',a]))
  const old=read(a+csv),now=read(b+csv)
  assert(digest(old)===digest(now),'Movement output is numerically equivalent but not byte-identical')
  files=old.trim().split('\n').slice(1).map(r=>r.split(',').at(-1)).filter(Boolean).map(k=>tag+'-'+k+'.png')
  assert.deepEqual(list(b),files.slice().sort())
  console.log(JSON.stringify({key,csvSHA256:digest(now),...report}))
 }else{
  const views=read('scripts/field/hearth/'+key+'.csv').trim().split('\n').map(r=>r.split(',')[0]+'.png')
  assert.deepEqual(files,views.sort())
 }
 let rows=[]
 for(const file of files)rows.push(await compare(a,b,file))
 const worst=k=>rows.slice().sort((x,y)=>y[k]-x[k])[0]
 const review=rows.filter(x=>x.centerFraction20>.01||x.fraction20>.02||x.centerMAE>2||x.mae>3)
 console.log(JSON.stringify({key,total:rows.length,same:rows.filter(x=>x.same).length,mean:rows.reduce((v,x)=>v+x.mae,0)/rows.length,worst:worst('mae'),worstCenter:worst('centerMAE'),review}))
 for(const {file} of review){
   const hashes=[a,b].map(folder=>digest(readFileSync(folder+'/'+file)))
   assert.deepEqual(hashes,reviewed[file],'Unreviewed image change '+key+'/'+file)
 }
}
