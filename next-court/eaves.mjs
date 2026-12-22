// Inspect sky-facing wall bands on either side of the near/far switch.
// The side away from the camera is omitted. Sample four fixed heights
// above window trim and below eave trim across the three eastern entries.
import {readFileSync} from 'node:fs'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {height} from '../../scripts/graded-height.mjs'
const dir=process.argv[2]
if(!dir||!/^[A-Za-z0-9-]+$/.test(dir))throw Error('Need output subfolder name')
const record=JSON.parse(readFileSync('scripts/next-court/3528/packet.json'))
const [x0,y0,z0]=record.anchor, C=Math.cos(record.yaw),S=Math.sin(record.yaw)
const views=readFileSync(new URL('east-court.csv',import.meta.url),'utf8').trim().split('\n').map(row=>row.split(',')).filter(([name])=>/east-(near|far|return)/.test(name))
const results={}
const stats=t=>{let a=t.slice().sort((l,r)=>l-r);return [.1,.5,.9].map(q=>+a[Math.floor(a.length*q)].toFixed(2))}
for(const [id,...row] of views){
 const [x,z,tx,tz,eye,fov,aim]=row.map(Number),[W,H]=[1920,1080]
 const y=height(x,z)+eye,ty=height(tx,tz)+aim
 const d=Math.hypot(tx-x,tz-z),v=Math.hypot(d,y-ty),s=(y-ty)/v,c=d/v
 const dx=(tx-x)/d,dz=(tz-z)/d,F=.5*H/Math.tan(fov*Math.PI/360)
 const img=await loadImage('output/'+dir+'/'+id+'.png'),context=createCanvas(W,H).getContext('2d')
 context.drawImage(img,0,0)
 const pixels=context.getImageData(0,0,W,H).data
 function project(u,h,l){
   const i=x0+C*u-S*l,j=y0+h,k=z0+S*u+C*l
   const a=dx*(i-x)+dz*(k-z),w=(j-y),m=F/(c*a-s*w)
   const X=Math.floor(W*.5+m*(dx*(k-z)-dz*(i-x))),Y=Math.floor(H*.5-m*(c*w+s*a))
   let mean=0
   for(let i=X-1;i<=X+1;i++)for(let j=Y-1;j<=Y+1;j++){
     const r=4*(j*W+i)
     mean+=(.2126*pixels[r]+.7152*pixels[r+1]+.0722*pixels[r+2])/9
   }
   return mean
 }
 const result={}
 for(const [i,door] of [[3,'3242'],[9,'3243'],[13,'3244']]){
  const [u,v]=record.localRing[i],end=record.localRing[i+1][1]
  function band(h0){const samples=[]
   for(let v1=v+.3;v1<end-.3;v1+=.1)for(let j=0;j<4;j++)
    samples.push(project(u+(id==='east-far'?0:.017),h0+j*.045,v1))
   return stats(samples)
  }
  result[door]={rim:band(5.19),betweenFloors:band(3.03)}
 }
 results[id]=result
}
console.log(JSON.stringify({dir,method:"Screen-space P10, median, P90 luma 3x3 taps sampled at local h5.19..5.325 on each projection. Control h3.03..3.165. 10 cm spacing along east wall excluding corners.",results},null,2))
