// Native controls captured by the preceding signed player. Report visual
// differences separately from exact binary and property assertions.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {readFileSync as read,readdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const [before,after,mode]=process.argv.slice(2)
assert(!mode||mode==='--wildwood')
if(mode)assert.equal(before,'output/wildwood-final')
assert(before&&after&&before!==after)
const w=1920,h=1080,n=w*h
const canvas=createCanvas(w,h),g=canvas.getContext('2d')
const digest=b=>createHash('sha256').update(b).digest('hex')
async function pixels(buffer){
 const im=await loadImage(buffer)
 assert(im.width===w&&im.height===h)
 g.clearRect(0,0,w,h)
 g.drawImage(im,0,0)
 return g.getImageData(0,0,w,h).data
}
const rows=[]
for(const [folder,count] of [['175',22],['street',30],['houses',10],['grove',27]]){
 const names=src=>readdirSync(src+'-'+folder).filter(x=>x.endsWith('.png')).sort()
 const files=names(before)
 assert.equal(files.length,count)
 assert.deepEqual(files,names(after))
 const ids=[before,after].map(prefix=>{
   const log=read(prefix+'-'+folder+'/game.log','utf8')
   assert(log.includes('Metal 1920x1080 offscreen=True'))
   const id=log.match(/^Mono path\[0\] = '.*\/(Amherst [^/]+)\.app\/Contents\/Resources\/Data\/Managed'/m)?.[1]
   assert(id)
   return id
 })
 assert.equal(ids[0],mode?'Amherst Wildwood':'Amherst Grove')
 assert.notEqual(ids[0],ids[1])
 for(const file of files){
   const [old,live]=[before,after].map(dir=>read(dir+'-'+folder+'/'+file))
   let sum=0,wide=0,peak=0
   if(!old.equals(live)){
     const a=await pixels(old),b=await pixels(live)
     for(let i=0;i<a.length;i+=4){
       let r=Math.abs(a[i]-b[i]),u=Math.abs(a[i+1]-b[i+1]),v=Math.abs(a[i+2]-b[i+2])
       sum+=r+u+v
       const max=Math.max(r,u,v)
       if(max>16)wide++
       if(max>peak)peak=max
     }
   }
   rows.push({file:folder+'/'+file,ids,original:digest(old),current:digest(live),meanRGB:sum/(n*3),pixelsOver16:wide,peak})
 }
}
rows.sort((a,b)=>b.meanRGB-a.meanRGB)
console.log(JSON.stringify({before,after,shots:rows.length,identical:rows.filter(r=>r.peak===0).length,
  maxMeanRGB:rows[0].meanRGB,largestFractionAbove16:Math.max(...rows.map(r=>r.pixelsOver16))/n,rows},null,2))
