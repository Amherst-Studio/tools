// Same survey camera at five independent release shots.
import {readFileSync} from 'node:fs'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import assert from 'node:assert/strict'
const ctx=createCanvas(1920,1080).getContext('2d')
const pairs=[
  ['hearth-verified-home','porch','hearth/home'],['hearth-verified-views','porch-front','hearth/views'],
  ['eastbank-release-extra','east-175','east/extra'],['porchlight-release-home','porch','hearth/home'],
  ['porchlight-release-views','porch-front','hearth/views']]
const src=pairs.map(([dir,name,src])=>readFileSync('scripts/field/'+src+'.csv','utf8').split('\n').find(r=>r.startsWith(name+',')).split(',').slice(1).join(','))
assert.equal(new Set(src).size,1)
const files=await Promise.all(pairs.map(async([dir,name])=>await loadImage('output/'+dir+'/'+name+'.png')))
const data=files.map(i=>{assert(i.width===1920&&i.height===1080);ctx.drawImage(i,0,0);return ctx.getImageData(0,0,1920,1080).data})
for(let i=0;i<4;i++){
 const j=(i===1)?4:3
 if(i===j)continue
 const src=data[i],dst=data[j]
 let sad=0,max=0,over=0,total=0
 for(let y=0;y<1080;y++)for(let x=0;x<1920;x++){
  const p=(x+y*1920)*4
  for(let c=0;c<3;c++){
   const v=Math.abs(src[p+c]-dst[p+c])
   max=Math.max(max,v);sad+=v;total++;if(v>20)over++
  }
 }
 console.log(pairs[i][0],pairs[j][0],{mean:sad/total,max,over,fraction:over/total})
 assert(sad/total<1&&over/total<.005)
}
