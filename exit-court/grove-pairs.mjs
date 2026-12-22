// Run at repository root with the two native 3515.csv and 3515-extra.csv capture folders.
// node scripts/exit-court/grove-pairs.mjs NEW_DIRECTORY output/<main> output/<extra>
// node scripts/exit-court/grove-pairs.mjs NEW_DIRECTORY --baseline
// See grove-controls.json for the 31 untouched Court Drive source hashes.
import {readFileSync as read,writeFileSync as write,openSync,readSync,closeSync,mkdirSync,existsSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {inflateSync,inflateRawSync} from 'node:zlib'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import assert from 'node:assert/strict'

const [out,main,extra,mode]=process.argv.slice(2),baseline=main==='--baseline'
assert(out&&(baseline?!extra:main&&extra)&&(!mode||mode==='--candidate'),'Expected NEW_DIRECTORY and 3515 and 3515-extra captures, or NEW_DIRECTORY --baseline')
assert(!existsSync(out),'Output must be a fresh directory')
const W=1920,H=1080,band=84,margin=.24,control='Amherst Court Drive',release='Amherst Grove'
const sha=data=>createHash('sha256').update(data).digest('hex')
const round=value=>+value.toFixed(5)
const configs=JSON.parse(read(new URL('grove-controls.json',import.meta.url)))
const version=baseline?'controls':mode?'candidate':'release'
const report={version,width:W,height:H,method:'The two source camera manifests and all Court Drive images are pinned by SHA-256. Only low views have new runtime lens records. Static clearance checks include packed solids and parked cars. Image flags are review prompts, not a verdict on visible art or motion.',captures:[],clearance:[],frames:[],returnCheck:[],pairs:[]}
const featured=new Map([
 ['from-3528','Approach from the north court'],
 ['exit-doors','Front elevation'],
 ['door-3322','Middle entrance and steps'],
 ['deck-3835','Rear steps and landing'],
 ['exit-roof','Roof and parking court']
])
const resultNames=new Set()
const batches=configs.map(({csv,cameraHash,root,shots},i)=>{
 const manifest=read(csv)
 assert.equal(sha(manifest),cameraHash,'Changed camera file '+csv)
 const views=manifest.toString().trim().split(/\r?\n/).map(row=>{
  const [id,...values]=row.split(','),[x,z,tx,tz,lift,fov,target]=values.map(Number)
  assert(values.length===7&&values.map(Number).every(Number.isFinite)&&id in shots&&!resultNames.has(id),row)
  resultNames.add(id)
  return {id,row,x,z,tx,tz,lift,fov,target,low:lift<2}
 })
 assert.equal(views.length,i?4:27)
 assert.equal(views.filter(v=>v.low).length,i?2:18)
 return {views,root,shots,other:[main,extra][i]}
})
const all=batches.flatMap(b=>b.views),low=all.filter(v=>v.low)
assert.equal(all.length,31)
assert.equal(low.length,20)
assert.equal(all.find(v=>v.id==='exit-near').row.split(',').slice(1).join(','),all.find(v=>v.id==='exit-return').row.split(',').slice(1).join(','))
const frameFile=(folder,id)=>join(folder,id+'.png')
const pathFor=new Map()
const match=/^AMHERST Exit lens ([\w-]+) x=([-.\d]+) z=([-.\d]+) eye=([-.\d]+) target=([-.\d]+) fov=([.\d]+) obstacles=(\d+) clear=1$/
let game
for(const {views,root,other} of batches)for(const dir of baseline?[root]:[root,other]){
 const before=dir===root
 if(!before)assert(!batches.some(b=>resolve(b.root)===resolve(dir)),'Controls cannot be the revised frames')
 const log=read(join(dir,'game.log'),'utf8'),run=read(join(dir,'run.txt'),'utf8')
 const app=log.match(/^Mono path\[0\] = '(.+\.app)\/Contents\/Resources\/Data\/Managed'/m)?.[1]
 assert(app,'Missing player in '+dir)
 const name=app.split('/').pop().slice(0,-4)
 assert(name.startsWith('Amherst ')&&!/AMHERST failed|Unhandled Exception:|NullReferenceException|Shader error:/i.test(log),'Player or engine error in '+dir)
 assert(/AMHERST device .* Metal 1920x1080 offscreen=True/.test(run),'Native 1080p required for '+dir)
 if(before)assert.equal(name,control)
 else {
  if(!mode)assert.equal(name,release,'Final pairs require the Grove player. For testing only append --candidate.')
  game??=name
  assert.equal(name,game,'Mismatched revised players')
 }
 const assets=join(existsSync(app)?app:name+'.app','Contents/Resources/Data/StreamingAssets/Amherst')
 assert(!pathFor.has(name)||pathFor.get(name)===assets,'Expected the same app for both sets')
 pathFor.set(name,assets)
 const entry={name,dir,views:views.length,lens:[]}
 if(!before){
  const records=log.split(/\r?\n/).filter(s=>s.startsWith('AMHERST Exit lens '))
  const expected=views.filter(v=>v.low)
  assert.equal(records.length,expected.length,dir+' low lens count')
  for(const [j,v] of expected.entries()){
   const rec=records[j].match(match)
   assert(rec,'Malformed lens record '+records[j])
   const [,id,x,z,y,Y,fov,count]=rec
   assert.equal(id,v.id)
   assert(+count>0&&Math.abs(+x-v.x)<.0001&&Math.abs(+z-v.z)<.0001&&Math.abs(+fov-v.fov)<.0001,'Unsettled or changed lens '+id)
   entry.lens.push({id,eye:+y,target:+Y,active:+count})
  }
 }
 report.captures.push(entry)
}
assert.equal(pathFor.size,baseline?1:2)
const grades=[]
for(const [name,path] of pathFor){
 const grade=join(path,'grading.bin')
 process.env.AMHERST_GRADE_INPUT=grade
 const {height}=await import('../../scripts/graded-height.mjs?player='+encodeURIComponent(name))
 const world=all.map(v=>({id:v.id,eye:height(v.x,v.z)+v.lift,target:height(v.tx,v.tz)+v.target}))
 grades.push(world)
 for(const r of report.captures.filter(c=>c.name===name).flatMap(c=>c.lens)){
  const pose=world.find(v=>v.id===r.id)
  assert(Math.abs(r.eye-pose.eye)<.002&&Math.abs(r.target-pose.target)<.002,'Unexpected lens heights at '+r.id)
 }
 report.clearance.push(checkStored(name,path))
}
if(!baseline)for(const [i,g] of grades[0].entries()){
 const revised=grades[1][i]
 assert(Math.abs(g.eye-revised.eye)<.002&&Math.abs(g.target-revised.target)<.002,'Changed elevation at '+g.id)
}

// Within the active neighborhoods measure conservative separation from the oriented
// bounding rectangles. When outlines exist a polygon edge may tighten the bound.
function checkStored(name,root){
 const keys=new Set(),solids=[]
 for(const q of low)for(let u=-3;u<=3;u++)for(let v=-3;v<=3;v++)
   keys.add((Math.floor(q.x/144)+u)+','+(Math.floor(q.z/144)+v))
 const index=JSON.parse(read(join(root,'index.bin'))),fd=openSync(join(root,'world.bin'),'r')
 for(const key of keys){
  if(!index[key])continue
  const [pos,len]=index[key],buf=Buffer.alloc(len)
  assert.equal(readSync(fd,buf,0,len,pos),len)
  const page=inflateSync(buf)
  const [items,boxes]=JSON.parse(page.subarray(4,4+page.readUInt32LE()))
  for(const [x,z,w,d,a,poly] of boxes)solids.push({kind:'footprint',key,x,z,w,d,a,poly})
  for(const [id,x,,z,a,sx,,sz] of items)if(id>=44&&id<50)
   solids.push({kind:'parked',key,x,z,a,w:2.36*sx,d:5.1*sz})
 }
 closeSync(fd)
 const gardens=read(join(root,'gardens.bin'))
 assert.equal(gardens.toString('ascii',0,4),'GDN1')
 let pos=4
 for(let i=0;i<3;i++)pos+=4+gardens.readUInt32LE(pos)
 while(pos<gardens.length){
  const key=gardens.readInt16LE(pos)+','+gardens.readInt16LE(pos+2),len=gardens.readUInt32LE(pos+4),n=gardens.readUInt32LE(pos+8)
  pos+=12
  if(keys.has(key)&&n){
   const data=inflateRawSync(gardens.subarray(pos,pos+len))
   for(let j=0;j<n;j++){
    const o=146*146*2+j*13,car=data[o]>=44
    solids.push({kind:car?'parked':'post',key,x:data.readFloatLE(o+1),z:data.readFloatLE(o+5),a:data.readFloatLE(o+9),w:car?2.36:.36,d:car?5.10:.8})
   }
  }
  pos+=len
 }
 assert(solids.length>300,'Incomplete world '+name)
 function outlineDistance(x,z,p){
  let inside=false,dist=Infinity
  for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
   const a=p[i],b=p[i+1],u=p[j]-a,v=p[j+1]-b
   if((b>z)!==(p[j+1]>z)&&x<a+u*(z-b)/v)inside=!inside
   const t=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/(u*u+v*v||1)))
   dist=Math.min(dist,Math.hypot(x-a-t*u,z-b-t*v))
  }
  return inside?0:dist
 }
 const lenses=low.map(q=>{
  let gap=Infinity,nearest
  for(const {kind,key,x,z,w,d,a,poly} of solids){
   const u=q.x-x,v=q.z-z,c=Math.cos(a),s=Math.sin(a)
   let bound=Math.max(0,Math.abs(c*u+s*v)-w*.5,Math.abs(c*v-s*u)-d*.5)
   if(bound<gap&&poly?.length)bound=Math.max(bound,outlineDistance(q.x,q.z,poly))
   if(bound<gap){gap=bound;nearest={key,kind,x,z}}
  }
  assert(Number.isFinite(gap)&&gap>margin,name+' blocked '+q.id+' by '+JSON.stringify(nearest))
  return {id:q.id,minimum:round(gap),nearest}
 })
 return {name,solids:solids.length,margin,minimum:Math.min(...lenses.map(l=>l.minimum)),lenses}
}


// The screen review spots missing shaders, blank frames and possible foliage
// occlusion. A trunk can be grey. Inspect the recorded deck and roof views too.
function pixels(context){
 return Buffer.from(context.getImageData(0,0,W,H).data)
}
const canvas=createCanvas(W,H).getContext('2d')
async function readFrame(dir,id,pin){
 const file=frameFile(dir,id),data=read(file),hash=sha(data)
 if(pin)assert.equal(hash,pin,'Changed control '+file)
 const img=await loadImage(data)
 assert(img.width===W&&img.height===H,'1080p expected '+file)
 canvas.clearRect(0,0,W,H)
 canvas.drawImage(img,0,0)
 const raw=pixels(canvas)
 const stat={file,sha256:hash},hist=new Uint32Array(256)
 let n=0,green=0,pink=0,center=0
 for(let y=2;y<H;y+=4)for(let x=2;x<W;x+=4){
  const i=(y*W+x)*4,r=raw[i],g=raw[i+1],b=raw[i+2]
  hist[(54*r+183*g+19*b)>>8]++;n++
  if(r>210&&g<48&&b>210)pink++
  if(Math.abs(x-W/2)<W*.21&&Math.abs(y-H/2)<H*.27){
   center++
   if(g>r*1.06+6&&g>b*1.08+7)green++
  }
 }
 function quantile(p){let t=n*p;for(let i=0;i<256;i++)if((t-=hist[i])<=0)return i}
 stat.luma=[quantile(.03),quantile(.5),quantile(.97)]
 stat.greenCenterShare=round(green/center)
 stat.magentaSamples=pink
 stat.flags=[]
 if(stat.greenCenterShare>(/^(deck-|roof-)/.test(id)?.12:.2))stat.flags.push('Inspect possible foliage')
 if(stat.luma[2]-stat.luma[0]<12)stat.flags.push('Low image contrast')
 if(pink>=5)stat.flags.push('Possible shader error')
 assert(stat.luma[2]!==stat.luma[0]&&pink<100,'Blank or broken material '+file)
 return {raw,img,stat}
}
function measured(before,after,dx=0,dy=0){
 let sum=0,n=0,changed=0
 for(let y=2;y<H-2;y+=3)for(let x=2;x<W-2;x+=3){
  const p=(x+y*W)*4,q=p+(dx+dy*W)*4
  const d=Math.abs(before[p]-after[q])+Math.abs(before[p+1]-after[q+1])+Math.abs(before[p+2]-after[q+2])
  sum+=d;n++;if(d>36)changed++
 }
 return {meanChannel:round(sum/n/3),above12Share:round(changed/n)}
}
function checkReturn(name,before,after){
 const shifts=[]
 for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)shifts.push({dx,dy,...measured(before,after,dx,dy)})
 shifts.sort((a,b)=>a.meanChannel-b.meanChannel)
 const centered=shifts.find(v=>!v.dx&&!v.dy)
 const review=!!(shifts[0].dx||shifts[0].dy||centered.meanChannel>4||centered.above12Share>.05)
 report.returnCheck.push({name,centered,bestShift:shifts[0],review})
}
// Compare unchanged context details, not remodeled areas. Camera placement
// comes from the frozen input rows and the new lens records. Pixel agreement
// is supporting evidence only: shadows and temporal filtering can differ.
const context={
 'exit-walk':[20,164,333,465], // 3528, white gable
 'from-3528':[1675,520,1915,820], // neighboring blue gable
 'exit-roof':[158,189,531,333] // rear house
}
function checkContext(id,before,after){
 const [x0,y0,x1,y1]=context[id],shifts=[]
 for(let dx=-2;dx<=2;dx++)for(let dy=-2;dy<=2;dy++){
  let sum=0,n=0
  for(let y=y0;y<y1;y+=2)for(let x=x0;x<x1;x+=2){
   const i=4*(y*W+x),j=i+4*(dy*W+dx)
   for(let k=0;k<3;k++)sum+=Math.abs(before[i+k]-after[j+k])
   n+=3
  }
  shifts.push({dx,dy,meanChannel:round(sum/n)})
 }
 shifts.sort((a,b)=>a.meanChannel-b.meanChannel)
 return {rectangle:context[id],bestShift:shifts[0],review:!!(shifts[0].dx||shifts[0].dy)}
}
async function compose(id,left,right){
 const page=createCanvas(W,(band+H)*2),g=page.getContext('2d')
 const title='Village Park   /   '+featured.get(id)
 assert(featured.has(id))
 const panels=[]
 for(const [j,frame] of [left,right].entries()){
  const top=j*(band+H),player=j?game:control
  g.fillStyle='#17282b';g.fillRect(0,top,W,band)
  g.fillStyle=j?'#9eefd2':'#ffd39a';g.fillRect(0,top,10,band)
  g.textBaseline='middle';g.textAlign='left';g.font='bold 37px "Helvetica Neue", Arial, sans-serif'
  g.fillText(j?(mode?'TRIAL':'AFTER'):'BEFORE',39,top+band/2)
  g.fillStyle='#fbfdff';g.font='37px "Helvetica Neue", Arial, sans-serif'
  assert(g.measureText(title).width<W-800)
  g.fillText(title,255,top+band/2)
  g.textAlign='right';g.fillStyle='#d0dcdd';g.font='32px "Helvetica Neue", Arial, sans-serif'
  assert(g.measureText(player).width<485)
  g.fillText(player,W-37,top+band/2)
  g.drawImage(frame.img,0,top+band)
  panels.push({y:top+band,player,source:frame.stat.sha256})
 }
 const data=page.toBuffer('image/png')
 const decoded=await loadImage(data)
 g.clearRect(0,0,W,page.height)
 g.drawImage(decoded,0,0)
 for(const [j,frame] of [left,right].entries()){
  assert(frame.raw.equals(Buffer.from(g.getImageData(0,panels[j].y,W,H).data)),'Panel pixels changed '+id)
 }
 const file=id+'.png'
 write(join(out,file),data,{flag:'wx'})
 report.pairs.push({id,file,sha256:sha(data),panels})
}
mkdirSync(out,{recursive:true})
let original,revised
for(const {views,root,shots,other} of batches){
 for(const v of views){
  const left=await readFrame(root,v.id,shots[v.id])
  const right=baseline?null:await readFrame(other,v.id)
  const row={id:v.id,row:v.row,before:left.stat}
  if(right){
   row.after=right.stat
   row.change=measured(left.raw,right.raw)
   if(context[v.id])row.context=checkContext(v.id,left.raw,right.raw)
   if(featured.has(v.id))await compose(v.id,left,right)
  }
  if(v.id==='exit-near'){original=left.raw;revised=right?.raw}
  if(v.id==='exit-return'){
   checkReturn(control,original,left.raw)
   if(right)checkReturn(game,revised,right.raw)
  }
  report.frames.push(row)
 }
}
assert.equal(report.frames.length,31)
assert.equal(report.pairs.length,baseline?0:featured.size)
write(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'})
console.log(JSON.stringify({version,out,cameras:report.frames.length,lowNativeChecks:report.captures.map(c=>c.lens.length),
 clearance:report.clearance.map(c=>({name:c.name,solids:c.solids,minimumMetres:c.minimum})),
 context:report.frames.filter(f=>f.context).map(f=>[f.id,f.context.bestShift]),
 flagged:report.frames.filter(f=>(f.after||f.before).flags.length).map(f=>[f.id,(f.after||f.before).flags]),returnCheck:report.returnCheck,
 panels:report.pairs.map(p=>p.file)},null,2))

