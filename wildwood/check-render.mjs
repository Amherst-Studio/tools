// Analyse the nine native Wildwood captures. Keep the view coordinates and
// probe positions fixed across releases, and print RGB evidence before checks.
import {readFileSync as read} from 'node:fs'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {Vector3 as V} from 'three'
import assert from 'node:assert/strict'
import {height} from '../../scripts/graded-height.mjs'
const dir=process.argv[2]
assert(dir,'Pass a capture folder')
const views=read(new URL('./ground-views.csv',import.meta.url),'utf8').trim().split('\n')
const c=createCanvas(1920,1080).getContext('2d'),reports=[]
const median=a=>a.sort((x,y)=>x-y)[a.length>>1]
const channels=a=>[0,1,2].map(i=>Math.round(median(a.map(p=>p[i]))))
const chroma=p=>p[1]-p[2]
const luma=p=>.2126*p[0]+.7152*p[1]+.0722*p[2]
for(const row of views){
 const name=row.split(',')[0]
 const [a,b,A,B,h,fov,H]=row.split(',').slice(1).map(Number)
 const eye=new V(a,height(a,b)+h,b),target=new V(A,height(A,B)+H,B)
 const aim=target.sub(eye).normalize(),u=aim.clone().cross(new V(0,1,0)).normalize(),v=u.clone().cross(aim)
 const lens=540/Math.tan(Math.PI*fov/360)
 const pic=await loadImage(dir+'/'+name+'.png')
 assert.deepEqual([pic.width,pic.height],[1920,1080])
 c.drawImage(pic,0,0)
 function pixel(x,z){
   const far=Math.floor(a/144)-Math.floor(x/144)>3
   // Near SWALK 7386 is raised by the curb ramp. The horizon is lowered
   // 54 cm relative to the six metre terrain samples in Horizon.cs.
   const h=far?-.54:name.includes('-link-')?.104:0
   const p=new V(x,height(x,z)+h,z).sub(eye)
   const X=Math.round(960+lens*u.dot(p)/aim.dot(p)),Y=Math.round(540-lens*v.dot(p)/aim.dot(p))
   assert(X>2&&X<1917&&Y>2&&Y<1077)
   const bytes=c.getImageData(X-2,Y-2,5,5).data
   const rgb=[0,0,0]
   for(let i=0;i<bytes.length;i+=4)for(let k=0;k<3;k++)rgb[k]+=bytes[i+k]/25
   return rgb
 }
 if(name.includes('-link-')){
   // Exclude the pole foot. Sample each side of the marked town point.
   const link=[],grass=[]
   for(let i=-9;i<=9;i++)if(Math.abs(i)>=4){
     for(const w of [-.21,0,.21]){
       const s=.175*i
       link.push(pixel(102.204+.635*s+.773*w,255.953+.773*s-.635*w))
       grass.push(pixel(106.5+.635*s+.773*w,252.4+.773*s-.635*w))
     }
   }
   const road=channels(link),island=channels(grass)
   reports.push({name,road,island,gMinusB:chroma(road),chromaGap:chroma(island)-chroma(road)})
 }else{
   const west=[],east=[],delta=[]
   for(let i=-10;i<=10;i++){
     const left=pixel(A-.68,B+i*.145),right=pixel(A+.68,B+i*.145)
     west.push(left);east.push(right);delta.push(Math.abs(luma(left)-luma(right)))
   }
   const left=channels(west),right=channels(east)
   reports.push({name,west:left,east:right,medianSeam:+median(delta).toFixed(2),minGrass:Math.min(chroma(left),chroma(right))})
 }
}
console.log(JSON.stringify(reports,null,2))
assert.equal(reports.length,9)
for(const r of reports){
 if(r.road)assert(r.chromaGap>=20&&r.gMinusB<30,'Review asphalt crossing vs island in '+r.name)
 else assert(r.minGrass>=18&&r.medianSeam<30,'Review grass continuity in '+r.name)
}
