// From the repository root, pass the capture directory and its matched
// views.csv. Optionally provide a control folder with identical cameras.
// Screen-space luma in 8-bit code values, not physical reflectance.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {readFileSync as read} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {Vector3 as V} from 'three'
import assert from 'node:assert/strict'
const [dir,manifest,control]=process.argv.slice(2)
assert(dir&&manifest,'Pass capture folder and the matched views.csv')
const load=p=>import(pathToFileURL(resolve(p)))
const {height}=await load('scripts/graded-height.mjs')
const {rampPoint}=await load('scripts/field/crossing/landing.mjs')
const cameras=read(manifest,'utf8').trim().split(/\r?\n/)
const g=createCanvas(1920,1080).getContext('2d')
const median=a=>a.slice().sort((p,q)=>p-q)[Math.floor(a.length/2)]
const mean=a=>a.reduce((s,t)=>s+t,0)/a.length
const round=x=>Math.round(x*100)/100
const supplemental=cameras.some(r=>r.startsWith('ramp-road-oblique,'))
const targets=supplemental
 ?['ramp-road-oblique','ramp-east-over'].flatMap(name=>[-1,1].map(side=>({name,side})))
 :[-1,1].map(side=>({name:side<0?'ramp-west-toe':'ramp-east-toe',side}))
for(const {name,side} of targets){
 const [a,b,A,B,h,F,H]=cameras.find(r=>r.startsWith(name+',')).split(',').slice(1).map(Number)
 const eye=new V(a,height(a,b)+h,b),look=new V(A,height(A,B)+H,B)
 const f=look.sub(eye).normalize(),r=f.clone().cross(new V(0,1,0)).normalize(),up=r.clone().cross(f)
 const lens=540/Math.tan(F*Math.PI/360)
 function project(s,v,lift){
   const p=new V(...rampPoint(side,s,v));p.y+=lift;p.sub(eye)
   return [960+lens*r.dot(p)/f.dot(p),540-lens*up.dot(p)/f.dot(p)]
 }
 const report=[]
 for(const folder of [dir,control].filter(Boolean)){
  const im=await loadImage(join(folder,name+'.png'))
  assert(im.width===1920&&im.height===1080)
  g.drawImage(im,0,0)
  const data=g.getImageData(0,0,1920,1080).data
  function tap(s,v,h){
    const [x,y]=project(s,v,h)
    assert(x>2&&x<1918&&y>2&&y<1078)
    const X=Math.floor(x-.5),Y=Math.floor(y-.5),dx=x-.5-X,dy=y-.5-Y
    const l=(a,b)=>{
      const i=4*(a+b*1920)
      return .2126*data[i]+.7152*data[i+1]+.0722*data[i+2]
    }
    return (1-dy)*((1-dx)*l(X,Y)+dx*l(X+1,Y))+dy*((1-dx)*l(X,Y+1)+dx*l(X+1,Y+1))
  }
  const n=side<0?34:35,bed=[],tops=[],concrete=[],pair=[],pitch=.05842
  for(let j=0;j<n;j++){
    const v=(j-(n-1)*.5)*pitch
    for(let i=0;i<10;i++){
      const s=.3598+(i-4.5)*pitch,top=tap(s,v,.00808)
      // Pick a clear spot between rows along the direction of travel,
      // away from plate boundaries and casting bases.
      const base=mean([-.5,.5].map(d=>tap(s+pitch*d,v,.003)))
      tops.push(top);bed.push(base);pair.push(top-base)
      concrete.push(tap(.805+.023*i,v,0))
    }
  }
  report.push({folder,n:tops.length,bed:round(median(bed)),tops:round(median(tops)),
   concrete:round(median(concrete)),plateDifference:round(median(concrete)-median(bed)),
   capDelta:round(median(pair)),capAbsDelta:round(median(pair.map(Math.abs))),
   lighterCapPercent:round(100*pair.filter(x=>x>0).length/pair.length)})
 }
 console.log(JSON.stringify({name,side,center:project(.3598,0,.003).map(round),report}))
}
