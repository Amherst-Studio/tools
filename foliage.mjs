// Native canopy atlas. Foliage and bark are procedurally drawn original art.
import {createCanvas} from '@napi-rs/canvas'
import {random} from '../src/geo.js'
import fs from 'node:fs'
import {sprays} from './leaf-sprays.mjs'
const rand=random(91637)
fs.writeFileSync('Unity/Assets/Resources/northern_foliage.png',sprays())
// Continuous layered ridges along the trunk. Periodic sampling hides the UV seam.
const bark=createCanvas(512,1024),brush=bark.getContext('2d'),data=brush.createImageData(512,1024)
function octave(w,h){
 const values=Float32Array.from({length:w*h},()=>rand())
 const f=(x,y)=>values[(y%h)*w+((x%w+w)%w)]
 return (u,v)=>{
   const x=Math.floor(u*w),y=Math.floor(v*h)
   let a=u*w-x,b=v*h-y
   a=a*a*(3-2*a);b=b*b*(3-2*b)
   return ((1-a)*f(x,y)+a*f(x+1,y))*(1-b)+((1-a)*f(x,y+1)+a*f(x+1,y+1))*b
 }
}
const warp=octave(11,9),ridge=octave(39,14),grit=octave(128,133),line=octave(114,49)
const flakes=octave(51,35),lichen=octave(29,53),figure=octave(11,16),curl=octave(42,28)
for(let y=0;y<1024;y++)for(let x=0;x<512;x++){
 const v=y/1024,u=x/512,a=grit(u,v),q=u+.041*warp(u,v)+.009*curl(u,v)+.0041*a
 const s=ridge(q,v),t=line(q,v)
 const relief=flakes(q,v),plate=figure(q,v),crust=lichen(q,v)
 const crack=.19+.128*plate-.054*a
 const light=38+s*43+a*32+(t-.56)*48+rand()*30+(relief-.5)*42+13*plate-
   (s<crack||t<.18?26:0)+(s>=crack&&ridge(q-.003,v)<crack?22:0)
 const pale=crust+plate*.42+.14*a>.999?24+18*a:0
 data.data.set([light+pale*.69,light*.868+pale,light*.723+pale*.77,255],(y*512+x)*4)
}
brush.putImageData(data,0,0)
fs.writeFileSync('Unity/Assets/Resources/Bark.png',bark.toBuffer('image/png'))
