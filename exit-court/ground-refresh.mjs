// Offline only. Recalculate the six 4:2:0 JPEG MCUs touching the surveyed
// Grove lawn, using exactly the same rasterizer as the full atlas. jpegtran
// copies the untouched quantized coefficients, never decoding/re-saving them.
import assert from 'node:assert/strict'
import {readFileSync as read,writeFileSync as write,mkdirSync,statSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {execFileSync as run} from 'node:child_process'
import {createCanvas,ImageData,loadImage} from '@napi-rs/canvas'

const here=fileURLToPath(new URL('.',import.meta.url))
assert(process.argv[2]&&process.argv[3],"Pass an isolated ground capture folder and new output folder")
const dir=resolve(process.argv[2]),out=resolve(process.argv[3])
const src=resolve(process.argv[4]||'Unity/Assets/Resources/DistantStreets.jpg')
const tran=process.env.JPEGTRAN||'/opt/homebrew/opt/jpeg-turbo/bin/jpegtran'
const sha=buf=>createHash('sha256').update(buf).digest('hex')
const source=sha(read(src))
assert.equal(source,'fa9f61b1ef62d39da999337d5c384944410c65b3945078b17995a607a97c7b05','Review baseline or refuse repeat application')
process.env.AMHERST_GROUND=dir
const {manifest}=await import('../../scripts/verge-cells.mjs')
const {surveyStreets}=await import('../verges.mjs')
const cells=['0,-3','1,-3']
assert.equal(read(dir+'/cells.csv','utf8'),cells.join('\n')+'\n')
assert.equal(statSync(dir+'/base.rgba').size,524288)
assert.match(read(dir+'/game.log','utf8'),/^AMHERST ground survey passed 2 pages/m)
assert.deepEqual(JSON.parse(read(dir+'/source.json')),{...JSON.parse(manifest()),pages:2,cells})
assert(!process.argv.includes('--flat-paint'))
const n=8192,scale=1.125,east=x=>3648+x/scale,south=z=>4000+z/scale
const x=3760,y=3616,w=32,h=48,t=n-h-y
assert.deepEqual([east(126),south(-432),east(162),south(-378)],[x,y,x+w,y+h])
assert([x,t,w,h].every(a=>a%16===0))
const bytes=new Uint8ClampedArray(w*h*4).fill(255)
const stats=surveyStreets(bytes,east,south,{x,y,w,h,cells})
assert.equal(stats.pages,2)
for(let i=0;i<bytes.length;i+=4)assert(bytes[i]<255&&bytes[i+1]<255&&bytes[i+2]<255,'Unpopulated survey crop')
const canvas=createCanvas(w,h),ctx=canvas.getContext('2d')
ctx.putImageData(new ImageData(bytes,w,h),0,0)
const patch=canvas.toBuffer('image/jpeg',98)
const box=w+'x'+h+'+'+x+'+'+t,old=run(tran,['-crop',box,src])
// Identical sampling and quantization tables only. No full-image requantization.
function profile(b){
 const chunks=[]
 assert.equal(b.readUInt16BE(0),0xffd8)
 for(let i=2;i<b.length;){
  const op=b.readUInt16BE(i),end=i+2+b.readUInt16BE(i+2)
  if(op===0xffdb||op===0xffc0)chunks.push(b.subarray(i,end).toString('hex'))
  if(op===0xffda)break
  i=end
 }
 assert.equal(chunks.length,3)
 return chunks
}
assert.deepEqual(profile(patch),profile(old))
async function colors(buf){
 const pic=await loadImage(buf)
 assert.equal(pic.width,w);assert.equal(pic.height,h)
 ctx.drawImage(pic,0,0)
 const image=ctx.getImageData(0,0,w,h).data
 return (X,Z)=>{
   const i=4*((n-1-t-Math.floor(south(Z)))*w+Math.floor(east(X))-x)
   return Array.from(image.slice(i,i+3))
 }
}
const before=await colors(old),after=await colors(patch)
const witnesses=[]
for(const X of [142.5,143.8,144.2,145.5]){
 const Z=-402.3
 witnesses.push({X,Z,from:before(X,Z),to:after(X,Z)})
}
assert(witnesses[1].to[1]>witnesses[1].from[1]+25,'Native grass signal absent in LOD atlas')
mkdirSync(out)
const save=(name,b)=>write(out+'/'+name,b,{flag:'wx'})
save('old.jpg',old);save('patch.jpg',patch)
const target=out+'/DistantStreets.jpg'
run(tran,['-copy','all','-drop','+'+x+'+'+t,out+'/patch.jpg','-outfile',target,src])
const replacement=run(tran,['-crop',box,target])
assert.deepEqual(replacement,run(tran,[out+'/patch.jpg']))
// Zero just the changed area before hashing canonical JPEG streams. This
// detects *any* coefficient difference outside the six requested MCUs.
const outside=file=>sha(run(tran,['-copy','none','-wipe',box,file],{maxBuffer:50000000}))
const unchanged=outside(src)
assert.equal(outside(target),unchanged)
const report={source,result:sha(read(target)),box,unchanged,stats,witnesses}
save('audit.json',JSON.stringify(report,null,2)+'\n')
console.log(report)
