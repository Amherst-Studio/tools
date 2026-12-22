// Measure the site's own distant detail before/after on one native player.
// These windows deliberately omit the street and adjacent properties.
// They do not certify all LODs elsewhere in the scene.
import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {join} from 'node:path'
import {loadImage,createCanvas} from '@napi-rs/canvas'
const [path,...rest]=process.argv.slice(2)
assert(path&&!rest.length,'Supply one distance capture folder')
const W=1920,H=1080,ctx=createCanvas(W,H).getContext('2d')
async function values(id){
 const img=await loadImage(read(join(path,'ridge-'+id+'.png')))
 assert(img.width===W&&img.height===H)
 ctx.drawImage(img,0,0)
 const rgb=ctx.getImageData(0,0,W,H).data,y=new Float32Array(W*H)
 for(let i=0;i<y.length;i++)y[i]=.2126*rgb[i*4]+.7152*rgb[i*4+1]+.0722*rgb[i*4+2]
 return y
}
function test(near,far,[x,y,w,h]){
 let n=0,mae=0,sharpInner=0,sharpOuter=0,aligned=0,edges=0
 const edge=(plane,i)=>Math.max(Math.abs(plane[i-1]-plane[i+1]),Math.abs(plane[i-W]-plane[i+W]))
 for(let j=y;j<y+h;j++)for(let i=j*W+x;i<j*W+x+w;i++){
   mae+=Math.abs(near[i]-far[i]);n++
   const a=edge(near,i),b=edge(far,i)
   sharpInner+=a;sharpOuter+=b
   if(a<20)continue
   edges++
   let best=0
   for(let t=-W;t<=W;t+=W)for(let d=-1;d<=1;d++)best=Math.max(best,edge(far,i+t+d))
   if(best>=10)aligned++
 }
 const round=x=>+x.toFixed(4)
 return {box:[x,y,w,h],pixels:n,mean:round(mae/n),edgeCount:edges,contrastRatio:round(sharpOuter/sharpInner),edgeRetention:round(aligned/edges)}
}
const areas={west:[[721,465,251,159],[997,469,132,165]],north:[[773,387,351,112],[931,516,158,134]]}
const results={}
for(const [key,boxes] of Object.entries(areas)){
 const near=await values('inner-'+key),far=await values('outer-'+key)
 results[key]=boxes.map(box=>test(near,far,box))
}
console.log(JSON.stringify({path,...results},null,2))
for(const [key,list] of Object.entries(results))for(const q of list)
 assert(q.mean>0&&q.mean<12&&q.edgeCount>100&&q.contrastRatio>.60&&q.contrastRatio<1.45&&q.edgeRetention>.70,'Lost LOD detail or mismatched cameras '+key+' '+q.box)

