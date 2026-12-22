// Refresh only native survey blocks touched by the Wildwood verge field.
// Use --west for the classroom verge update on the signed Wildwood release.
// The default is the signed Grove release. Its existing JPEG coefficients
// stay intact, including all untouched blocks inside the bounding box.
import assert from 'node:assert/strict'
import {readFileSync as read,writeFileSync as write,mkdirSync,statSync} from 'node:fs'
import {resolve} from 'node:path'
import {inflateRawSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {execFileSync as run} from 'node:child_process'
import {createCanvas,ImageData,loadImage} from '@napi-rs/canvas'
import {schoolFrame} from '../../scripts/school-sites.mjs'
import {wildwoodGround} from '../../scripts/wildwood-ground.mjs'
import packet from '../../src/wildwood-parking.json' with {type:'json'}
import outer from '../../src/wildwood-outer.json' with {type:'json'}

const west=process.argv[2]==='--west'
if(west)process.argv.splice(2,1)
const inspect=process.argv[2]==='--inspect'
assert(inspect||process.argv[2]&&process.argv[3],'Pass an isolated ground capture and a fresh staging folder')
const src=resolve((inspect?process.argv[3]:process.argv[4])||'.source-versions/'+(west?'wildwood-release-02':'grove-release-01')+'/Unity/Assets/Resources/DistantStreets.jpg')
const tran=process.env.JPEGTRAN||'/opt/homebrew/opt/jpeg-turbo/bin/jpegtran'
const sha=b=>createHash('sha256').update(b).digest('hex')
const source=sha(read(src))
assert.equal(source,west?'4d58b71fdceeccd00378da2f9dc3f53484b465cd4d32f50ed6bdca890e2509aa':'28ad3cd172a8a7c8f82dcf368583616068b6183a64edad04f2aec1aaafb2b552','Review signed atlas baseline or refuse repeat application')
const cells=west?['0,1','0,2']:['0,1','1,1']
const n=8192,east=x=>3648+x/1.125,south=z=>4000+z/1.125
const x=east(west?36:54),y=south(west?270:180),w=east(west?126:180)-x,h=south(west?342:288)-y,t=n-h-y
const nx=w/16,ny=h/16
assert.deepEqual([x,t,w,h],west?[3680,3888,80,64]:[3696,3936,112,96])
const box=w+'x'+h+'+'+x+'+'+t
const field=[],blocks=new Set()
const stamp=(i,j,r,g,b)=>{
 field.push([i,j,g|Number(b)])
 // The 54 modified RGB samples are inside this filter footprint too.
 for(const du of [-.5,.5])for(const dv of [-.5,.5]){
  const u=Math.floor((east(.5*i+.25+du)-x)/16)
  const v=Math.floor((south(.5*j+.25+dv)-y)/16)
  assert(u>=0&&u<nx&&v>=0&&v<ny)
  blocks.add(nx*v+u)
 }
}
if(west){
 const {westGround}=await import('./west-ground.mjs')
 westGround(schoolFrame('wild'),stamp)
}else wildwoodGround(packet,schoolFrame('wild'),stamp,outer)
assert.equal(sha(JSON.stringify(field)),west?'bc9d533dbbd06d637661ea55e08b5b51efac68f05d7e3121b5ecb3128a5eaa28':'7628a52348a49ad509ca1107efe38179118d4f3a6a59134fd133a908351c0112')
// Preserve every off-site coefficient, including gaps inside a row.
assert.deepEqual([...blocks].sort((a,b)=>a-b),west?[3,4,5,6,7,8,9,10,11,12,13,14,16,17,18]:[4,5,10,11,12,13,16,17,18,19,20,22,23,24,25,28,29,30,31,35,36,37])
const slices=[]
for(let v=0;v<ny;v++)for(let u=0;u<nx;){
 if(!blocks.has(nx*v+u)){u++;continue}
 const start=u++
 while(u<nx&&blocks.has(nx*v+u))u++
 const at='+'+start*16+'+'+(h-(v+1)*16)
 slices.push({at,rect:(u-start)*16+'x16'+at})
}
const crop=(image,rect)=>typeof image==='string'?run(tran,['-crop',rect,image]):run(tran,['-crop',rect],{input:image})
const old=crop(src,box)
async function decode(image,width=w,height=h){
 const pic=await loadImage(image)
 assert.deepEqual([pic.width,pic.height],[width,height])
 const ctx=createCanvas(width,height).getContext('2d')
 ctx.drawImage(pic,0,0)
 return ctx.getImageData(0,0,width,height).data
}
const prior=await decode(old)
const color=(image,x0,z0)=>{
 const i=4*((n-1-t-Math.floor(south(z0)))*w+Math.floor(east(x0))-x)
 return Array.from(image.slice(i,i+3))
}
const samples=west?[
 ['field turf',94.383,314.418],['table lawn',98.128,299.892],
 ['classroom lawn',105,302.077],['bicycle pad',90.007,302.549],
 ['service asphalt',80.329,319.263],['hall approach',89.542,314.45],
 ['picnic verge',95.314,300.377],['main lot',83.603,296.148],['brown field',70.332,313.174]
]:[
 ['west bend',79.75,269.5],['west head',93.5,261],
 ['SWALK 7386',102.20,255.95],['east head',111,248],
 ['retired tip',140,217],['seam west',143.5,220],['seam east',144.5,220]
]
const witnesses=samples.map(([name,X,Z])=>({name,X,Z,from:color(prior,X,Z)}))
if(inspect){
 console.log({source,field:field.length,blocks:blocks.size,box,slices});console.table(witnesses)
 process.exit(0)
}
const dir=resolve(process.argv[2]),out=resolve(process.argv[3])
process.env.AMHERST_GROUND=dir
const {manifest}=await import('../../scripts/verge-cells.mjs')
const {surveyStreets}=await import('../../scripts/verges.mjs')
assert.equal(read(dir+'/cells.csv','utf8'),cells.join('\n')+'\n')
assert.equal(statSync(dir+'/base.rgba').size,524288)
assert.match(read(dir+'/game.log','utf8'),/^AMHERST ground survey passed 2 pages/m)
assert.deepEqual(JSON.parse(read(dir+'/source.json')),{...JSON.parse(manifest()),pages:2,cells})
assert(!process.argv.includes('--flat-paint'))
// Check the proposed mask against the actual packed survey source. A
// historic two-page survey does not attest to a newer parking boundary.
const walks=read('Unity/Assets/StreamingAssets/Amherst/walks.bin')
assert.equal(walks.toString('ascii',0,4),'WKS1')
const pages=new Map()
for(let i=0;i<walks.readUInt32LE(4);i++){
 const k=8+12*i,key=walks.readInt16LE(k)+','+walks.readInt16LE(k+2)
 if(!cells.includes(key))continue
 const at=walks.readUInt32LE(k+4)
 const page=inflateRawSync(walks.subarray(at,at+walks.readUInt32LE(k+8)))
 assert.equal(page.length,290*290*4)
 pages.set(key,page)
}
assert.equal(pages.size,2)
for(const [i,j,g] of field){
 const k=4*((j%288+1)*290+i%288+1)+1
 const actual=pages.get([Math.floor(i/288),Math.floor(j/288)].join())[k]
 assert.equal(west?actual&254:actual,g,'Stale verge field at '+i+','+j)
}
const bytes=new Uint8ClampedArray(w*h*4).fill(255)
const stats=surveyStreets(bytes,east,south,{x,y,w,h,cells,west})
assert.equal(stats.pages,2)
for(let i=0;i<bytes.length;i+=4)assert(bytes[i]<255&&bytes[i+1]<255&&bytes[i+2]<255,'Unpopulated survey crop')
const canvas=createCanvas(w,h)
canvas.getContext('2d').putImageData(new ImageData(bytes,w,h),0,0)
const fresh=canvas.toBuffer('image/jpeg',98)
function profile(b){
 const chunks=[]
 assert.equal(b.readUInt16BE(0),0xffd8)
 for(let i=2;i<b.length;){
  const op=b.readUInt16BE(i),end=i+2+b.readUInt16BE(i+2)
  if(op===0xffdb||op===0xffc0)chunks.push(b.subarray(i,end).toString('hex'))
  if(op===0xffda)break
  i=end
 }
 assert.equal(chunks.length,3)
 return chunks
}
assert.deepEqual(profile(fresh),profile(old))
mkdirSync(out)
function save(name,b){
 const f=out+'/'+name
 write(f,b,{flag:'wx'})
 return f
}
// One coefficient-only operation on the full atlas. Prepare the small
// stencil in memory to avoid repeated full-size transcodes and extra files.
let patch=old
for(const [i,{at,rect}] of slices.entries()){
 const file=save('row-'+i+'.jpg',crop(fresh,rect))
 patch=run(tran,['-drop',at,file],{input:patch})
}
for(const {rect} of slices)assert.deepEqual(crop(patch,rect),crop(fresh,rect))
const mask=image=>slices.reduce((input,{rect})=>run(tran,['-wipe',rect],{input}),image)
assert.deepEqual(mask(patch),mask(old),'Off-site JPEG coefficients inside the crop changed')
const current=await decode(patch)
for(const p of witnesses)p.to=color(current,p.X,p.Z)
console.table(witnesses)
const green=([r,g,b])=>g-b
if(west){
 // The raw path overlay in verges.mjs is warm concrete on -6 and
 // neutral asphalt on -30. Check both raw and JPEG colors so neither
 // the slab nor the adjoining brown field can pass as green turf.
 for(const [i,p] of witnesses.entries()){
  const raw=color(bytes,p.X,p.Z)
  if(i===3){
   const slab=[179,165,146]
   assert(raw.every((a,c)=>Math.abs(a-slab[c])<=3),'Concrete missing at '+p.name)
   assert(p.to.every((a,c)=>Math.abs(a-slab[c])<=6),'Concrete lost in JPEG at '+p.name)
  }else if([0,1,2,6].includes(i)){
   for(const [r,g,b] of [raw,p.to])assert(g-r>=7&&g-b>35,'Missing west turf at '+p.name)
  }else if(i===8){
   for(const [r,g,b] of [raw,p.to])assert(r-g>10&&g-b>25,'Brown field lost')
  }else{
   assert(Math.max(...raw)-Math.min(...raw)<12&&green(p.to)<15,'Paving turned to lawn at '+p.name)
  }
 }
}else{
 assert(green(witnesses[1].to)>15&&green(witnesses[3].to)>15,'Planted islands missing')
 assert(green(witnesses[2].to)<15,'Public link still covered by the old lawn')
 assert(green(witnesses[5].to)>15&&green(witnesses[6].to)>15,'East head lost grass across x=144')
}
save('old.jpg',old)
const target=out+'/DistantStreets.jpg'
run(tran,['-copy','all','-drop','+'+x+'+'+t,save('patch.jpg',patch),'-outfile',target,src])
assert.deepEqual(crop(target,box),patch)
const outside=file=>sha(run(tran,['-copy','none','-wipe',box,file],{maxBuffer:50000000}))
const unchanged=outside(src)
assert.equal(outside(target),unchanged,'JPEG coefficients outside Wildwood changed')
const grove='32x48+3760+4528'
assert.deepEqual(crop(target,grove),crop(src,grove),'Grove regression')
// Chroma interpolates one sample over a 4:2:0 block boundary. Check
// decoded sRGB too, counting the one-pixel fringe separately.
const W=w+32,H=h+32,halo=W+'x'+H+'+'+(x-16)+'+'+(t-16)
const before=await decode(crop(src,halo),W,H),after=await decode(crop(target,halo),W,H)
function chosen(i,j){
 return i>=0&&i<w&&j>=0&&j<h&&blocks.has(nx*Math.floor((h-1-j)/16)+Math.floor(i/16))
}
let changed=0,fringe=0,fringeMax=0
for(let k=0;k<before.length;k+=4){
 const delta=Math.max(...[0,1,2].map(q=>Math.abs(before[k+q]-after[k+q])))
 if(!delta)continue
 const i=(k>>2)%W-16,j=Math.floor((k>>2)/W)-16
 if(chosen(i,j)){changed++;continue}
 assert([-1,0,1].some(a=>[-1,0,1].some(b=>chosen(i+a,j+b))),'Decoded change outside chroma fringe')
 fringe++;fringeMax=Math.max(fringeMax,delta)
}
assert(changed>0)
const report={source,result:sha(read(target)),box,samples:field.length,blocks:blocks.size,slices,unchanged,grove:sha(crop(target,grove)),
 changed,fringe,fringeMax,stats,witnesses,survey:sha(read(dir+'/base.rgba')),manifest:sha(read(dir+'/source.json'))}
save('audit.json',JSON.stringify(report,null,2)+'\n')
console.log(report)
