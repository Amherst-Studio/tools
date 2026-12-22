import {readFileSync as read,writeFileSync as write} from 'node:fs'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import assert from 'node:assert/strict'
const [prev='houseline-before',now='houseline-v2',file='scripts/houseline-views.csv']=process.argv.slice(2)
const poses=new Map(read(file,'utf8').trim().split('\n').map(line=>{
 const [name,...nums]=line.split(',');return [name,nums.map(Number)]
}))
// Same camera offset for both builds. Limit subpixel jitter from TAA
// by sampling at 1/3 scale. Include moving leaves and the horizon.
const width=640,height=360,g=createCanvas(width,height).getContext('2d')
async function shot(dir,name){
 const image=await loadImage('output/'+dir+'/'+name+'.png')
 assert(image.width===1920&&image.height===1080)
 g.drawImage(image,0,0,width,height)
 return g.getImageData(0,0,width,height).data
}
const report=[]
const cuts=[...poses.keys()].filter(k=>k.endsWith('-far')).map(k=>k.slice(0,-4))
assert(cuts.length>=3)
for(const cut of cuts){
 const a=cut+'-far',b=cut+'-near'
 const [x,z,...cam]=poses.get(a),[u,v,...target]=poses.get(b)
 assert.deepEqual(cam,target)
 assert(Math.abs(Math.hypot(x-u,z-v)-.08)<1e-6)
 assert(Math.floor(x/144)!==Math.floor(u/144)||Math.floor(z/144)!==Math.floor(v/144))
 const analysis={cut}
 for(const [key,dir] of [['before',prev],['after',now]]){
   const A=await shot(dir,a),B=await shot(dir,b)
   let change=0,high=0,count=0
   for(let p=0;p<A.length;p+=4){
     const d=(Math.abs(A[p]-B[p])+Math.abs(A[p+1]-B[p+1])+Math.abs(A[p+2]-B[p+2]))/3
     if(d>16)high++
     count++;change+=d
   }
   analysis[key]={name:dir,mean:change/count,changed:high,pixels:count,percent:100*high/count}
 }
 report.push(analysis)
 console.log(cut,'mean',analysis.before.mean.toFixed(3),analysis.after.mean.toFixed(3),'percent above 16',analysis.before.percent.toFixed(2),analysis.after.percent.toFixed(2))
}
write('output/'+now+'/differences.json',JSON.stringify(report,null,2)+'\n')
for(const {cut,before,after} of report){
 assert(after.mean<before.mean&&after.changed<before.changed,'Inspect '+cut)
}
