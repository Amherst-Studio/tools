// The low-frequency base is the corrected Streetside atlas. The fine
// samples are a fresh full-resolution sRGB GroundMix readback from Metal.
// Crop three extra pixels to bilinearly reconstruct the outer edge.
import {readFileSync as read,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import assert from 'node:assert/strict'
const sha=b=>createHash('sha256').update(b).digest('hex')
const folder='Unity/Assets/Resources/'
const photo=read(folder+'DistantStreets.jpg')
assert.equal(sha(photo),'050d57b7fb275834c13160d61bcb7c137f71d43094032f4c58f685b42b3ef720')
import {inflateSync} from 'node:zlib'
const raw=process.argv.slice(2).find(a=>!a.startsWith('--'))
const bytes=raw?read(raw):inflateSync(read(new URL('page.rgba.z',import.meta.url)))
assert.equal(sha(bytes),'2848c3097f2417d143428b46fe67d9896b789e1591c865adaf836513f72733f9')
const W=1024,M=134,p=createCanvas(M,M).getContext('2d')
p.drawImage(await loadImage(photo),4157,5085,M,M,0,0,M,M)
const atlas=p.getImageData(0,0,M,M).data
const canvas=createCanvas(W,W),g=canvas.getContext('2d')
const image=g.createImageData(W,W)
const lin=Array.from({length:256},(_,i)=>Math.pow(i/255,2.2))
for(let y=0;y<W;y++)for(let x=0;x<W;x++){
 const i=4*(x+y*W),j=4*(x+(W-y-1)*W)
 const t=Math.min(1,(Math.min(x,y,1023-x,1023-y)+.5)/28)
 const r=t*t*(3-2*t)
 const u=2.5+(x+.5)/8,v=2.5+(y+.5)/8
 const a=u%1,b=v%1,k=4*(Math.floor(u)+M*Math.floor(v))
 for(let s=0;s<3;s++){
    const c=k+s,A=lin[atlas[c]]*(1-a)+lin[atlas[c+4]]*a,B=lin[atlas[c+4*M]]*(1-a)+lin[atlas[c+4*M+4]]*a
    image.data[i+s]=Math.round(255*Math.pow((A*(1-b)+B*b)*(1-r)+lin[bytes[j+s]]*r,1/2.2))
 }
 image.data[i+3]=255
}
g.putImageData(image,0,0)
const path=folder+'BendPage.png'
if(process.argv.includes('--create'))writeFileSync(path,canvas.toBuffer('image/png'),{flag:'wx'})
g.drawImage(await loadImage(read(path)),0,0)
assert(Buffer.from(image.data).equals(Buffer.from(g.getImageData(0,0,W,W).data)))
console.log('BendPage',sha(read(path)))
