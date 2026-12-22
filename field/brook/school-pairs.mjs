// Compare paired native views on the physical survey axis. No image outputs.
// Run from repository root with Node 22, pass 'middle' for the second visual addition.
import {readFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {pathToFileURL} from 'node:url'
const root=process.cwd()
process.chdir('.source-versions/linden-pond-01')
const {height}=await import(pathToFileURL('scripts/graded-height.mjs').href)
height(289,974)
process.chdir(root)
const middle=process.argv[2]==='middle',path='scripts/field/brook/'
assert(['middle','school',undefined].includes(process.argv[2]))
const read=p=>readFileSync(p,'utf8')
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0)
const sub=(a,b)=>a.map((x,i)=>x-b[i])
const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u]
const unit=a=>a.map(v=>v/Math.hypot(...a))
const world=(x,z,h)=>[x,height(x,z)+h,-z]
function camera(x,z,toX,toZ,h,fov,target){
 const origin=world(x,z,h),forward=unit(sub(world(toX,toZ,target),origin))
 const right=unit(cross([0,1,0],forward)), up=cross(forward,right)
 return (u,v,dy=.012)=>{
   const q=sub(world(u,v,dy),origin),depth=dot(q,forward)
   if(depth<.1)return null
   const f=540/(Math.tan(fov*Math.PI/360)*depth)
   const i=Math.floor(960+dot(q,right)*f),j=Math.floor(540-dot(q,up)*f)
   return i<3||j<3||i>=1917||j>=1077 ?null:4*(i+j*1920)
 }
}
const canvas=createCanvas(1920,1080),ctx=canvas.getContext('2d')
async function load(path){
 const im=await loadImage(path)
 assert.equal(im.width,1920);assert.equal(im.height,1080)
 ctx.drawImage(im,0,0)
 return ctx.getImageData(0,0,1920,1080).data
}
const median=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)]??null
const stem=middle?'middle-views':'brook-school-views'
// A 3x3 luma difference at projected world coordinates suppresses small antialiasing variations.
// Gap and flank samples are in the same pictures as the foreground target.
const views=read(path+stem+'.csv').trim().split(/\r?\n/)
assert.equal(views.length,middle?6:5)
const finalSchool=!middle && process.argv[3]==='brookside-release'
const names=middle?['LindenBrook','LindenBrookside']:['LindenPond',finalSchool?'LindenBrookside':'LindenBrook']
// Original Town 2009 footprints with a shared shift to MassGIS Spring 2025.
// These survey probes are independent of the runtime triangle lists.
const arrows=[
 [ // TOA09 20246
  [307.2312,593.4159],[308.3853,594.6362],[308.0114,594.7279],[309.1061,596.8044],
  [308.8639,596.9278],[308.6912,596.5997],[308.4787,596.3517],[308.2156,596.1583],
  [307.9154,596.0295],[307.5939,595.9719],[307.2679,595.9886],[307.5215,596.4688],
  [306.2673,596.0663],[306.9308,595.095],[307.1195,595.5652],[307.4901,595.5418],
  [307.8568,595.5999],[308.2019,595.7367],[307.7845,594.8268],[307.488,595.075],
  [307.2312,593.4159]
 ],
 [ // TOA09 20247
  [264.186,593.096],[262.7582,593.6272],[264.205,594.0746],[264.1591,594.0256],
  [264.1182,593.9719],[264.0826,593.9145],[264.0527,593.8535],[264.0288,593.7899],
  [264.0166,593.7439],[265.5948,593.7311],[265.5923,593.4405],[264.0059,593.4529],
  [264.0209,593.3865],[264.0424,593.322],[264.0698,593.2601],[264.1031,593.2015],
  [264.142,593.1465],[264.186,593.096]
 ],
 [ // TOA09 20248
  [276.167,602.0246],[275.911,601.8869],[275.159,603.284],[275.1081,603.2389],
  [275.0619,603.1891],[275.0208,603.1353],[274.9854,603.0778],[274.9559,603.0174],
  [274.9327,602.9545],[274.7121,604.4618],[275.7999,603.4083],[275.7349,603.425],
  [275.6682,603.4352],[275.6006,603.4388],[275.5329,603.4357],[275.4656,603.426],
  [275.4193,603.4146],[276.167,602.0246]
 ]
]
function margin(x,z,p){
 let near=Infinity,inside=false
 for(let i=1;i<p.length;i++){
  const [a,b]=p[i-1],[u,v]=p[i],dx=u-a,dz=v-b
  if((b>z)!==(v>z)&&x<(z-b)*dx/dz+a)inside=!inside
  const t=Math.min(1,Math.max(0,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)))
  near=Math.min(near,Math.hypot(x-a-dx*t,z-b-dz*t))
 }
 return inside?near:-near
}
let N=0
for(const state of (middle?['middle','mist']:['school','damp'])){
 const folders=middle?['output/brook-release-'+state,'output/'+(process.argv[3]??'brookside-release')+'-'+state]:
 ['output/brook-before-'+state, 'output/'+(finalSchool?'brookside-release-'+state:state==='school'?'brook-repeat-school':'brook-release-damp')]
 for(const [i,dir] of folders.entries()){
  const log=read(dir+'/game.log')
  assert(log.includes('/Amherst '+names[i]+'.app/Contents/'),dir)
  assert(log.includes('Metal 1920x1080 offscreen=True'),dir)
  assert.equal(log.includes('Stroll damp active wet=1.000 rain=0.000'),['mist','damp'].includes(state))
 }
 for(const [index,row] of views.entries()){
  const [name,...values]=row.split(','),project=camera(...values.map(Number))
  const expected=middle?['middle-fork','middle-fork-curb','middle-west','middle-west-bus','middle-return','middle-return-curb']:
    ['brook-school-south','brook-school-north','brook-school-seam','brook-school-wear','brook-school-top']
  assert.equal(name,expected[index])
  const a=await load(folders[0]+'/'+name+'.png'), b=await load(folders[1]+'/'+name+'.png')
  const response=k=>{
   let d=0
   for(let x=-4;x<=4;x+=4)for(let z=-7680;z<=7680;z+=7680){
    const i=k+x+z
    d+=(b[i]+2*b[i+1]+b[i+2])-(a[i]+2*a[i+1]+a[i+2])
   }
   return Math.round(d/36)
  }
  const paint=[],gap=[],flank=[],seam=[]
  if(middle){
   // Ignore 7.5 cm immediately inside each painted edge to avoid grazing-angle blur.
   // Treat 18–38 cm outside the outline as unpainted road.
   const p=arrows[Math.floor(index/2)]
   const [cx,cz]=[[307.68,595.43],[264.15,593.6],[275.36,603.23]][Math.floor(index/2)]
   for(let i=0;i<101;i++)for(let j=0;j<101;j++){
    const x=cx-2.5+.05*i,z=cz-2.5+.05*j
    const d=margin(x,z,p)
    if(d<.075&&(d>-.18||d<-.38))continue
    const k=project(x,z,d>0?.012:0)
    if(k!==null)(d>0?paint:flank).push(d>0?response(k):Math.abs(response(k)))
   }
  }else{
   // Survey-axis walk in 5 cm stations, including a sparse gap and the two-page x=288 seam.
   for(let j=0;j<=132;j++){
    const x=286.1+.05*j,z=974.397+.0786*(x-286.043)+(x<291?0:.065+.035*(x-291.344))
    const blocked=x>290.125&&x<291.49
    if(blocked && (x<290.4||x>291.2))continue
    const k=project(x,z)
    if(k===null)continue
    const d=response(k)
    if(blocked){gap.push(Math.abs(d));continue}
    if(Math.abs(x-288)<.11)seam.push(d)
    paint.push(d)
    for(const s of [-.44,.44]){
     const point=project(x,z+s,.001)
     if(point!==null)flank.push(Math.abs(response(point)))
    }
   }
  }
  console.log(name,state,'n',paint.length,'median',median(paint),'min',Math.min(...paint),
   'changed',paint.filter(v=>v>8).length,'seam',median(seam),'opening',median(gap),
   'adjacent',median(flank),'max',Math.max(...flank),'spill',flank.filter(v=>v>8).length,'/',flank.length)
  if(middle){
   const coverage=paint.filter(v=>v>8).length/paint.length
   const spill=flank.filter(v=>v>8).length/flank.length
   assert(paint.length>=150 && median(paint)>22 && coverage>.95, name+' faint or missing arrow '+coverage)
   assert(flank.length>300 && median(flank)<4 && spill<.02, name+' context changed '+spill)
  }else{
   assert(paint.length>=70 && Math.min(...paint)>7 && median(paint)>=45,name+' missing surface')
   assert(seam.length===5&&median(seam)>=35,name+' seam')
   if(!name.endsWith('seam'))assert(gap.length>=15&&Math.max(...gap)<=5,name+' opening')
   assert(flank.length>=120&&Math.max(...flank)<=6,name+' unpainted shoulder')
  }
  N+=paint.length
 }
}
console.log('Total projected inner-surface probes',N)
