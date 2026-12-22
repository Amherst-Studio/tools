// From the project root, supply capture folders in any order.
// node scripts/wildwood/compare.mjs --inspect output/wildwood-rim-{classroom,drive}
// node scripts/wildwood/compare.mjs NEW_FOLDER output/wildwood-final-{bikes,classroom,drive}
// Inspection validates a subset, including the PNG round trip, entirely in memory.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync, mkdirSync, readFileSync as read, writeFileSync as write} from 'node:fs'
import {join} from 'node:path'
import {createCanvas, loadImage} from '@napi-rs/canvas'

const W=1920,H=1080,bar=100
const [out,...dirs]=process.argv.slice(2),inspect=out==='--inspect'
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const shots=[
  {id:'bike-pad', title:'Bicycle racks and walkway', app:'Amherst Grove',
   folder:'output/wildwood-before-bikes', sha256:'07e60dd36154efc7f928923e6cd7cb0f6a3063542cc3c3e92a8c7c69d3db07da',
   csv:'bikes.csv',row:'bike-pad,84.86801,297.88900,89.39852,303.54913,1.65,55,0.53',
   anchors:[[775,204,1209,395],[1450,177,1870,409]]},
  {id:'classroom-east', title:'East classroom windows', app:'Amherst WildwoodLoop',
   folder:'output/wildwood-loop-classroom', sha256:'9e9fbf0a2b621c3245f3ba784beafd1320408c25b3989ad08b306ec07fc56fde',
   csv:'classroom.csv',row:'classroom-east,133.13079,257.20885,140.21712,266.06207,1.648,50,1.74467',
   anchors:[[52,154,300,422],[816,679,1270,907]]},
  {id:'wild-coupe-2', title:'Pavement at the east bend', app:'Amherst WildwoodStudy',
   folder:'output/wildwood-study-drive', sha256:'46b837521119c1344a0ed7327466eb9d2ba8358e6908ca8bd53ec9bed882e2da',
   csv:'wild-coupe.csv',row:'422,161.377,226.496,100.007,4.519,1,-1,0,-20.68,4,0.314,0.214,0',
   anchors:[[129,130,644,372],[824,680,1130,940]]}
]
assert(out&&dirs.length>0&&dirs.length<=shots.length,'Supply --inspect or a new directory, followed by capture folders')
assert(inspect||!existsSync(out),'Use a new output directory')
const sources=new Map()
for(const dir of dirs){
  const ids=shots.filter(s=>existsSync(join(dir,s.id+'.png')))
  assert.equal(ids.length,1,'Expected one supported camera per folder in '+dir)
  const id=ids[0].id
  assert(!sources.has(id),'Repeated camera '+id)
  sources.set(id,dir)
}
assert(inspect||sources.size===shots.length,'Final comparison requires all three cameras')

// Use the frozen GableTour coordinates and names. The moving shot is the
// second coupe checkpoint on road 2277, the first sample at or beyond 100 m.
function camera(shot,dir,run){
  const driving=shot.csv==='wild-coupe.csv'
  const csv=read(driving?join(dir,shot.csv):new URL(shot.csv,import.meta.url),'utf8')
  const rows=csv.trim().split(/\r?\n/)
  if(driving){
    assert(run.includes('AMHERST Wildwood 2277 both drives passed'),'Incomplete drive in '+dir)
    assert.equal(rows.slice(1).find(r=>Number(r.split(',')[3])>=100),shot.row,'Coupe checkpoint changed')
  }else{
    assert.deepEqual(rows.filter(r=>r.startsWith(shot.id+',')),[shot.row],'Changed camera '+shot.id)
    for(const r of rows)assert(existsSync(join(dir,r.split(',')[0]+'.png')),'Incomplete camera set in '+dir)
  }
}
const scratch=createCanvas(W,H).getContext('2d')
async function capture(shot,before){
  const dir=before?shot.folder:sources.get(shot.id),file=join(dir,shot.id+'.png')
  const run=read(join(dir,'run.txt'),'utf8'),log=read(join(dir,'game.log'),'utf8')
  assert(/AMHERST device .* Metal 1920x1080 offscreen=True/.test(run),'Expected native 1080p Metal capture in '+dir)
  assert(!/AMHERST failed|NullReferenceException|Unhandled Exception:|Shader error:/i.test(log),'Player error in '+dir)
  const app=log.match(/^Mono path\[0\] = '.*\/(Amherst [^/]+)\.app\/Contents\/Resources\/Data\/Managed'/m)?.[1]
  assert(app,'Missing native player in '+dir)
  if(before)assert.equal(app,shot.app)
  else if(!inspect)assert.equal(app,'Amherst Wildwood','Use --inspect for study players')
  else assert(/^Amherst Wildwood/.test(app)&&!shots.some(s=>s.app===app),'Expected a revised Wildwood capture')
  camera(shot,dir,run)
  const buf=read(file),sha256=sha(buf)
  if(before)assert.equal(sha256,shot.sha256,'Original control changed in '+dir)
  assert.equal(buf.subarray(0,8).toString('hex'),'89504e470d0a1a0a','Expected PNG in '+file)
  const image=await loadImage(buf)
  assert.deepEqual([image.width,image.height],[W,H],file)
  scratch.clearRect(0,0,W,H)
  scratch.drawImage(image,0,0)
  return {image,rgba:Buffer.from(scratch.getImageData(0,0,W,H).data),panel:{file,app,sha256}}
}

// Two stable details outside the edited region must still line up. Test the
// unchanged pixels directly. Never align, warp, crop or retouch the renders.
function register(a,b,rect){
  const [x0,y0,x1,y1]=rect
  let best={mean:Infinity}
  for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++){
    let sum=0,n=0
    for(let y=y0;y<y1;y+=3)for(let x=x0;x<x1;x+=3){
      const i=4*(y*W+x),j=i+4*(dy*W+dx)
      for(let k=0;k<3;k++)sum+=Math.abs(a[i+k]-b[j+k])
      n+=3
    }
    if(sum/n<best.mean)best={dx,dy,mean:sum/n}
  }
  return {rect,...best,mean:+best.mean.toFixed(4)}
}

async function compare(shot){
  const before=await capture(shot,true),after=await capture(shot,false)
  assert(!before.rgba.equals(after.rgba),'Identical screenshots for '+shot.id)
  const anchors=shot.anchors.map(r=>register(before.rgba,after.rgba,r))
  for(const a of anchors)assert(a.dx===0&&a.dy===0&&a.mean<8,'Review camera match '+shot.id+' '+JSON.stringify(a))
  const page=createCanvas(W,(H+bar)*2),g=page.getContext('2d')
  const panels=[before,after]
  for(const [i,{image,panel}] of panels.entries()){
    const y=i*(H+bar),color=i?'#a6ebd0':'#ffd494'
    const trial=i?panel.app!=='Amherst Wildwood':panel.app!=='Amherst Grove'
    const build=panel.app+(trial?'   ·   Work in progress':'')
    g.fillStyle='#12232a';g.fillRect(0,y,W,bar)
    g.fillStyle=color;g.fillRect(0,y,11,bar)
    g.textAlign='left';g.textBaseline='middle'
    g.font='bold 34px "Helvetica Neue", Arial, sans-serif'
    g.fillText(i?'AFTER':'BEFORE',36,y+bar/2)
    g.fillStyle='#ffffff';g.font='bold 37px "Helvetica Neue", Arial, sans-serif'
    const width=g.measureText(shot.title).width
    g.fillText(shot.title,230,y+bar/2)
    g.textAlign='right';g.font='32px "Helvetica Neue", Arial, sans-serif'
    assert(width+g.measureText(build).width<W-315,'Label overlap')
    g.fillStyle='#eef5f5';g.fillText(build,W-38,y+33)
    g.fillStyle='#afc5cf';g.font='24px "Helvetica Neue", Arial, sans-serif'
    g.fillText(shot.id+'   /   1920 × 1080',W-38,y+73)
    panel.top=y+bar;panel.workInProgress=trial
    g.drawImage(image,0,panel.top)
  }
  const png=page.toBuffer('image/png')
  g.clearRect(0,0,W,page.height);g.drawImage(await loadImage(png),0,0)
  for(const {rgba,panel} of panels)
    assert(rgba.equals(Buffer.from(g.getImageData(0,panel.top,W,H).data)),'Panel pixels changed in '+panel.file)
  return {png,receipt:{id:shot.id,file:shot.id+'.png',sha256:sha(png),csv:shot.csv,row:shot.row,
    anchors,before:before.panel,after:after.panel}}
}
const checked=[]
for(const shot of shots)if(sources.has(shot.id))checked.push(await compare(shot))
assert.equal(new Set(checked.map(c=>c.receipt.after.app)).size,1,'Revised views must come from one player')
const report={width:W,height:2*(bar+H),panelHeight:H,header:bar,pairs:checked.map(c=>c.receipt)}
if(!inspect){
  mkdirSync(out)
  for(const {png,receipt} of checked)write(join(out,receipt.file),png,{flag:'wx'})
  write(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'})
}
console.log(JSON.stringify({out,...report},null,2))
