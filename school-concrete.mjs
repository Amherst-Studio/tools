// Seamless float-finished concrete. Granular pores, sand, broom strokes and
// broad stains are independent of slab joints, which follow the site axes.
import {createCanvas} from '@napi-rs/canvas'
import {writeFileSync} from 'node:fs'
import {random} from '../src/geo.js'
const n=1024,r=random(198421)
function noise(w,h=w){
 const grid=Float32Array.from({length:w*h},()=>r()-.5)
 const at=(x,y)=>grid[(y%h)*w+x%w]
 return (u,v)=>{
    const a=u*w,b=v*h,i=Math.floor(a),j=Math.floor(b)
    let dx=a-i,dy=b-j
    dx*=dx*(3-2*dx);dy*=dy*(3-2*dy)
    return ((1-dx)*at(i,j)+dx*at(i+1,j))*(1-dy)+((1-dx)*at(i,j+1)+dx*at(i+1,j+1))*dy
 }
}
const canvas=createCanvas(n,n),ctx=canvas.getContext('2d'),pixels=ctx.createImageData(n,n)
const large=noise(5),stain=noise(19),cloud=noise(61),rough=noise(204),brush=noise(9,398),pore=noise(411)
for(let k=0;k<n*n;k++){
 const x=k%n/n,z=Math.floor(k/n)/n
 const wear=19*large(x,z)+12*stain(x,z)+12*cloud(x,z)+19*rough(x,z)+11*brush(x,z)
 const grit=pore(x,z),tone=wear+(r()-.5)*36+(grit<-.34?-53:grit>.32?22:0)-(r()<.011?r()*92:0)
 pixels.data.set([176+tone,168+tone,153+tone+6*stain(x,z),255],4*k)
}
ctx.putImageData(pixels,0,0)
writeFileSync('Unity/Assets/Resources/CampusConcrete.png',canvas.toBuffer('image/png'))
// Mulch with overlapping splinters, lit edges and dark crevices. Wrap
// splinters across the texture boundary before building the mip chain.
ctx.fillStyle='#806347';ctx.fillRect(0,0,n,n)
for(let i=0;i<52911;i++){
 const x=r()*n,y=r()*n,a=r()*6.2832,len=3+24*r()**2,w=2+5*r(),t=157+87*(r()-.5)+38*cloud(x/n,y/n)
 const color='rgb('+[t,t*.767,t*.556].map(Math.round).join(',')+')'
 for(const left of [x,...x<32?[x+n]:x>n-32?[x-n]:[]])for(const top of [y,...y<32?[y+n]:y>n-32?[y-n]:[]]){
    ctx.save();ctx.translate(left,top);ctx.rotate(a)
    ctx.fillStyle='#735339';ctx.fillRect(-.5*len,-w*.5,len+1,w+1)
    ctx.fillStyle=color;ctx.fillRect(-.47*len,-w*.5,len,w)
    ctx.fillStyle='#e8bf865d';ctx.fillRect(-.4*len,-w*.38,len*.91,.88)
    ctx.restore()
 }
}
writeFileSync('Unity/Assets/Resources/PlaygroundBark.png',canvas.toBuffer('image/png'))
