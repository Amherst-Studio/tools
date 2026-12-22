import {readFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import map from './map-native.mjs'
import {terrain} from './terrain.mjs'
const data=readFileSync('Unity/Assets/StreamingAssets/Amherst/grading.bin')
const grades=new Map()
for(let at=0;at<data.length;at+=4612){
 const id=data.readUInt32LE(at)
 assert(!grades.has(id)&&id>=0&&id<256*163)
 grades.set(id,new Int16Array(data.buffer,data.byteOffset+at+4,2304))
}
function value(u,v,graded){
 let base=terrain(u*3-10800,v*3-9300)
 if(!graded||u<0||v<0)return base
 const tile=grades.get((u/48|0)+(v/48|0)*256)
 return base+(tile?.[u%48+(v%48)*48]||0)*.001
}
function h(x,z,graded=true){
 let u=(x+10800)/3,v=(z+9300)/3,a=Math.floor(u),b=Math.floor(v)
 u-=a;v-=b
 let sum=u+v
 return sum<=1?value(a,b,graded)*(1-sum)+value(a+1,b,graded)*u+value(a,b+1,graded)*v:
  value(a+1,b+1,graded)*(sum-1)+value(a+1,b,graded)*(1-v)+value(a,b+1,graded)*(1-u)
}
for(let pt of [[660,-1045],[712,-1060],[-177,-2886],[-319,1609]])console.log(pt,terrain(...pt),h(...pt))
// Measure a 3-m second difference at 3-m intervals incl. interpolated triangle faces.
for(let filter of [null,/^(Cherry Lane|East Pleasant Street|State Street|Strong Street|North Pleasant Street|Main Street)$/]){
 const out=[[],[]]
 const worst=[]
 for(let [name,type,p] of map.roads){
  if(type<0||filter&&(!filter.test(name)||Math.abs(p[0])>1900||Math.abs(p[1])>4200))continue
  let next=0,prev=[null,null],grad=[null,null]
  for(let i=2;i<p.length;i+=2){
   let dx=p[i]-p[i-2],dz=p[i+1]-p[i-1],len=Math.hypot(dx,dz)
   if(!len)continue
   while(next<len){
    let x=p[i-2]+dx*next/len,z=p[i-1]+dz*next/len
    for(let j=0;j<2;j++){
     let y=h(x,z,j)
     if(prev[j]!==null){
      let slope=(y-prev[j])/3
      if(grad[j]!==null)out[j].push(Math.abs(slope-grad[j])*100)
      if(j&&grad[j]!==null&&Math.abs(slope-grad[j])>.06)worst.push([+Math.abs(slope-grad[j]).toFixed(3),name,Math.round(x),Math.round(z)])
      grad[j]=slope
     }
     prev[j]=y
    }
    next+=3
   }
   next-=len
  }
 }
 console.log(worst.length,worst.sort((a,b)=>b[0]-a[0]).slice(0,10))
 const stats=out.map(list=>{
  list.sort((a,b)=>a-b)
  return {count:list.length,rms:Math.sqrt(list.reduce((n,a)=>n+a*a,0)/list.length),p95:list[Math.floor(.95*list.length)],max:list.at(-1)}
 })
 console.log(filter?'selected streets':'network',stats)
 assert(stats[1].count>1000&&stats[1].rms<stats[0].rms*.8&&stats[1].p95<stats[0].p95*.8)
}
