// Run in the repository root. The prefix expands to -homes, -lots and -roofs.
// node scripts/field/whitney/compare-homes.mjs --inspect --baseline
// node scripts/field/whitney/compare-homes.mjs --inspect output/whitney-trial
// node scripts/field/whitney/compare-homes.mjs output/whitney-pairs output/whitney-final [whitney-north-wide ...]
// Use --all in place of selected camera IDs to save every view.
import assert from 'node:assert/strict'
import {readFileSync as read,writeFileSync as write,existsSync,mkdirSync,readdirSync} from 'node:fs'
import {join,basename} from 'node:path'
import {createHash} from 'node:crypto'
import {createCanvas,loadImage} from '@napi-rs/canvas'

const [dest,prefix,...selection]=process.argv.slice(2)
const inspect=dest==='--inspect',baseline=prefix==='--baseline'
assert(dest&&prefix&&(!baseline||inspect&&!selection.length),'Supply output or --inspect followed by capture prefix or --baseline')
assert(inspect||!existsSync(dest),'Choose a fresh directory')
const sha=buf=>createHash('sha256').update(buf).digest('hex')
const W=1920,H=1080,ctx=createCanvas(W,H).getContext('2d')
const frozen={
  "homes": {
    "sha": "e9ea91fe014847afab75b3c617094d7ec85e0e9aea904e1a8bb121c95b67dc94",
    "png": {
      "whitney-south-stair": "1d9fe4c5f8a4f9378a6b5c2aff962637e79782e52ff59404f3444447450e0ec9",
      "whitney-south-side": "1f068c17aabdd92b58cb9e2d98250e9b6fb48f596001f369b58c2925a81a9ca9",
      "whitney-north-porch": "5cbcd7d1c5df9a7fa09e41448823f0732e7dbecab36229066699a5b6092ddfa0",
      "whitney-north-side": "29a14e6f1df162e08911c125b97b7ed79fc90618d8990653106ab07553f71fa7",
      "whitney-north-driver": "08a7444b7eca89d9783dc8275baea688b501bcb746958050188f9fff99bc1e64",
      "whitney-south-driver": "004e271f7bcbd167017968852c568168ce6ba4caa74ef2e5e393988769e739c6",
      "whitney-north-street": "338b0ecc8c72a7a104e703e49a404aadf663a3b75e32f61f44871adac5ad3345",
      "whitney-south-street": "2c34d1e313d5598a6f3d8a5eeee244047350384b79b6a72dfc8980db20df1f28",
      "whitney-north-roof": "871332fb44934c1887c89596631afc29ca0beed0b848c86f0f6e8ffa18939f8d",
      "whitney-south-roof": "6fbe5832117b31a704d9bc86c32c0f75c9b9f785029d225cc03a05691ebc2edf"
    }
  },
  "lots": {
    "sha": "989f438bd1a9020738f41bec9d963cd14c0fe0fe12ea376831bafcc3e1bb05ee",
    "png": {
      "whitney-2913": "9e25bbedf8174c782b7a592b29a11a27639bbefb945cfbff84198fe709ef02d8",
      "whitney-2928": "4e8dc9ed81e0fd101078d08ec2065005d4cfae31699608f5426e1a44499ccb11",
      "whitney-6313": "d9f4bd7bdf8c0b4ac977b61a5122828b460775936b97359f07be772f0c7cdbe1",
      "whitney-6315": "eadb52725e5982ec15cb52096dacfbd4b9c647b77246d5cd4932504903680fd3",
      "whitney-block": "3d26e757d5ed4fe2cc14e97e85c348aee3de5ef54b0b978c4adcedb644aa6e2e"
    }
  },
  "roofs": {
    "sha": "f25569c8c53263a5991ee51a97b4639e9db1e5bcfc445ab7db4c3e396dbaaee3",
    "png": {
      "whitney-north-hip": "f435c2f2419c8a563c32e4fd16f35446c9729dfa53565900f992472260467d8c",
      "whitney-north-wide": "fee61197f387aab06a44bebe9ade05aea8c73af20d7976b988259528d6834136",
      "whitney-south-wide": "6236478c9fed46bbaa6a5feba3ed6096971e2a70a976d9eb26c0d68540e72043",
      "whitney-harvard-top": "a0be6bcf311c41b7f7ce84f84b979c9f667cc7341e082d6ca29bd43ec87f4adb"
    }
  }
}
const labels={
 'south-stair':'South house · West entrance', 'south-side':'South house · Side entrance',
 'north-porch':'North house · Porch', 'north-side':'North house · Side entrance',
 'north-driver':'North house · Driver height', 'south-driver':'South house · Driver height',
 'north-street':'North house · Street view', 'south-street':'South house · Street view',
 'north-roof':'North house · Tree canopy', 'south-roof':'South house · Roof',
 '2913':'South driveway', '2928':'North driveway', '6313':'West walk', '6315':'Side walk',
 'block':'Driveways from above', 'north-hip':'North house · Roof',
 'north-wide':'North frontage', 'south-wide':'South frontage', 'harvard-top':'Street from above'
}
// Fixed roofs, neighbouring walls and distant foliage outside the two
// replacement footprints. Fully rebuilt closeups lack stable anchors.
const anchors={"whitney-north-driver":[83,10,96,32],"whitney-south-driver":[89,45,97,58],"whitney-2913":[2,36,11,53],"whitney-2928":[84,32,97,52],"whitney-6313":[77,28,96,50],"whitney-block":[3,65,18,87],"whitney-harvard-top":[76,12,89,31]}
const defaults=['whitney-north-wide','whitney-south-wide','whitney-south-stair','whitney-2928','whitney-north-hip']
const all=Object.values(frozen).flatMap(o=>Object.keys(o.png))
const selected=selection.length===0?defaults:selection[0]==='--all'&&selection.length===1?all:selection
assert.equal(all.length,19)
assert.equal(new Set(selected).size,selected.length,'Duplicate selection')
for(const id of selected)assert(all.includes(id),'Unknown view '+id)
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
const pages=[],report={sets:[],pages:[],views:[]}
async function compare(id,a,b,before,after){
 const gap=80,c=createCanvas(W,(H+gap)*2),p=c.getContext('2d')
 const tops=[gap,H+gap*2]
 for(const [j,picture] of [a,b].entries()){
    const y=tops[j]-gap,label=(j?after:before).name
    p.fillStyle='#102328';p.fillRect(0,y,W,gap)
    p.fillStyle=j?'#a6ebd0':'#ffcf86';p.fillRect(0,y,10,gap)
    p.font='bold 35px "Helvetica Neue", Arial, sans-serif';p.textBaseline='middle';p.textAlign='left'
    p.fillText(baseline?'CHECK':j?'AFTER':'BEFORE',37,y+40)
    p.fillStyle='#f6fcfc';p.font='37px "Helvetica Neue", Arial, sans-serif'
    const title='Harvard Avenue   /   '+labels[id.slice(8)],n=p.measureText(title).width
    p.fillText(title,222,y+40)
    p.textAlign='right';p.fillStyle='#d7e4e6';p.font='32px "Helvetica Neue", Arial, sans-serif'
    assert(n+p.measureText(label).width<1590,'Caption overlap')
    p.fillText(label,W-36,y+40)
    p.drawImage(picture.img,0,tops[j])
 }
 const png=c.toBuffer('image/png')
 p.clearRect(0,0,W,c.height);p.drawImage(await loadImage(png),0,0)
 for(const [j,s] of [a,b].entries())
   assert(s.data.equals(Buffer.from(p.getImageData(0,tops[j],W,H).data)),'PNG panel mismatch '+s.file)
 if(baseline)return
 const file=id+'.png'
 pages.push({file,png});report.pages.push({file,sha256:sha(png),tops})
}
let app
for(const [set,control] of Object.entries(frozen)){
 const csv=read('scripts/field/whitney/'+set+'.csv')
 assert.equal(sha(csv),control.sha,'Camera file changed '+set)
 const rows=csv.toString().trim().split(/\r?\n/)
 assert.deepEqual(rows.map(r=>r.split(',')[0]),Object.keys(control.png))
 const before=player('output/whitney-before-'+set)
 const after=baseline?before:player(prefix+'-'+set)
 assert.equal(before.name,'Amherst Strong')
 if(!baseline)assert.notEqual(after.name,before.name,'Expected a revised player')
 if(app)assert.equal(app,after.name,'Mixed players')
 app=after.name
 const expected=Object.keys(control.png).map(id=>id+'.png').sort()
 for(const p of [before,after])assert.deepEqual(readdirSync(p.path).filter(q=>q.endsWith('.png')).sort(),expected,'Camera IDs '+p.path)
 report.sets.push({set,before,after,csv:control.sha})
 for(const row of rows){
   const id=row.split(',')[0]
   assert(labels[id.slice(8)],'Missing label '+id)
   const a=await frame(before.path,id,control.png[id])
   const b=baseline?a:await frame(after.path,id)
   if(!baseline)assert(!a.data.equals(b.data),'Unchanged capture '+id)
   const alignment=anchors[id]?registration(id,a.data,b.data):null
   report.views.push({id,row,control:a.hash,revised:baseline?null:b.hash,alignment})
   // The baseline previews one duplicate CHECK pair only in memory.
   if(baseline?id===defaults[0]:!inspect&&selected.includes(id))await compare(id,a,b,before,after)
 }
}
const checks=report.views.filter(q=>q.alignment)
assert.equal(checks.length,7)
if(!inspect){
 assert.equal(pages.length,selected.length)
 mkdirSync(dest)
 for(const {file,png} of pages)write(join(dest,file),png,{flag:'wx'})
 write(join(dest,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'})
}
console.log(JSON.stringify({app,dest,views:report.views.length,registered:checks.length,
 maxMAE:Math.max(...checks.map(q=>q.alignment.mean)),panels:pages.map(q=>q.file)},null,2))

