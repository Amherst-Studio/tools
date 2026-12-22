// Compare the same camera poses from the native Mac players. Highlight
// differences for a manual check. TAA and leaves can vary between frames.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const [before,after,views='scripts/return-views.csv']=process.argv.slice(2)
const w=1920,h=1080,ctx=createCanvas(w,h).getContext('2d')
async function picture(folder,name){
 const image=await loadImage('output/'+folder+'/'+name+'.png')
 assert.equal(image.width,w);assert.equal(image.height,h)
 ctx.drawImage(image,0,0)
 return ctx.getImageData(0,0,w,h).data
}
console.log('Native 1920 x 1080. RGB mean absolute channel error on a scale of 0–255.')
console.log('Changed is the % of pixels with any channel differing by > 32.')
console.log('The last column gives the most changed 64 x 64 area, top-left x,y.')
for(const line of readFileSync(views,'utf8').trim().split('\n')){
 const name=line.split(',')[0]
 if(!name||name.startsWith('#'))continue
 const a=await picture(before,name),b=await picture(after,name)
 let err=0,changed=0,max=0,spot='-'
 const bins=new Uint16Array(Math.ceil(w/64)*Math.ceil(h/64))
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=(x+y*w)*4,bin=(x>>6)+(y>>6)*Math.ceil(w/64)
    const r=Math.abs(a[i]-b[i]),g=Math.abs(a[i+1]-b[i+1]),s=Math.abs(a[i+2]-b[i+2])
    err+=r+g+s
    if(Math.max(r,g,s)>32){
       changed++
       if(++bins[bin]>max){max=bins[bin];spot=(x&~63)+','+(y&~63)}
    }
 }
 console.log(name.padEnd(16),(err/(3*w*h)).toFixed(3),(100*changed/(w*h)).toFixed(3)+'%',max,spot)
}
