// Compare actual decoded control frames, including duplicate native captures.
// Equal framing does not imply identical lighting or temporal antialiasing.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import assert from 'node:assert/strict'
import {join} from 'node:path'
const [a='output/exit-before',b='output/east-final-bays-east',name='parking-slip']=process.argv.slice(2)
const w=1920,h=1080
async function png(root){
 const src=await loadImage(join(root,name+'.png'))
 assert.equal(src.width,w);assert.equal(src.height,h)
 const c=createCanvas(w,h).getContext('2d')
 c.drawImage(src,0,0)
 return c.getImageData(0,0,w,h).data
}
const p=await png(a),q=await png(b)
let matches=0,delta=0,over8=0
for(let n=0;n<p.length;n+=4){
 const dr=Math.abs(p[n]-q[n]),dg=Math.abs(p[n+1]-q[n+1]),db=Math.abs(p[n+2]-q[n+2])
 delta+=dr+dg+db
 if(!(dr+dg+db))matches++
 if(Math.max(dr,dg,db)>8)over8++
}
const costs=[]
for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
 let cost=0
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
  const i=4*(y*w+x),j=i+4*(dy*w+dx)
  cost+=Math.abs(p[i]-q[j])+Math.abs(p[i+1]-q[j+1])+Math.abs(p[i+2]-q[j+2])
 }
 costs.push({dx,dy,mad:+(cost/(3*(w-2)*(h-2))).toFixed(6)})
}
costs.sort((u,v)=>u.mad-v.mad)
console.log(JSON.stringify({a,b,name,pixels:w*h,matches,pixelIdentical:matches===w*h,over8,meanAbsChannel:+(delta/(3*w*h)).toFixed(6),costs},null,2))
assert(costs[0].dx===0&&costs[0].dy===0,'Check possible one-pixel misregistration')
