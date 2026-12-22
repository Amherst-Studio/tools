// Original tileable cast concrete and iron-red warning panels. Texture
// coordinates run lengthwise on one slab, so scores follow curved streets.
import {createCanvas} from '@napi-rs/canvas'
import {writeFileSync} from 'node:fs'
import {random,clamp} from '../src/geo.js'
const rnd=random(47001)
function field(w,h=w){
 const a=Float32Array.from({length:w*h},()=>rnd()-.5)
 const at=(x,y)=>a[(y%h)*w+x%w]
 return (u,v)=>{
   u*=w;v*=h
   const x=Math.floor(u),y=Math.floor(v),dx=u-x,dy=v-y
   return (at(x,y)*(1-dx)+dx*at(x+1,y))*(1-dy)+(at(x,y+1)*(1-dx)+dx*at(x+1,y+1))*dy
 }
}
function texture(name,n,pixel){
 const c=createCanvas(n,n),ctx=c.getContext('2d'),img=ctx.createImageData(n,n)
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const u=(i+.5)/n,v=(j+.5)/n
    img.data.set([...pixel(u,v),255],4*(i+j*n))
 }
 ctx.putImageData(img,0,0)
 writeFileSync('Unity/Assets/Resources/'+name+'.png',c.toBuffer('image/png'))
}
const grit=field(527),brush=field(492,8),stain=field(6),grain=field(120),mottling=field(26)
texture('ScoredConcrete',1024,(u,v)=>{
 const p=u*2%1,q=v*2%1,x=Math.min(p,1-p),y=Math.min(q,1-q)
 const wear=31*stain(u,v)+18*mottling(u,v)+23*grain(u,v)+12*brush(u,v)+17*grit(u,v)
 const chips=rnd()<.014?-rnd()*88:(rnd()-.5)*49
 const t=[0,6,-7,-3][Math.floor(u*2)+2*Math.floor(v*2)]
 const joint=x+.005*grain(u,v),s=joint<.004?-72:joint<.009?-21:joint<.019?9:0
 const edge=clamp((.096-y+.042*mottling(u,v))/.085)
 const a=wear+chips+t+s-26*edge-13*clamp((.065-x)/.065)
 return [171+a,164+a,151+a+5*stain(v,u)]
})
texture('CastWarning',256,(u,v)=>{
 const x=u*6%1-.5,y=v*6%1-.5,r=Math.hypot(x,y)
 const l=clamp((.24-r)*45)
 const wear=21*stain(u,v)+24*mottling(u,v)+32*grain(u,v)+(rnd()-.5)*48
 const f=wear+16*l-92*(x+y)*l-(r>.224&&r<.286?36:0)-(Math.min(u,v,1-u,1-v)<.008?41:0)
 return [155+f,78+f,54+f]
})

// Unwrapped from street side to lawn. The first 23 percent is the
// accumulated grit in the lip of the gutter on Cherry Lane.
const fault=field(83,107),mica=field(958,1032),line=field(103,9)
texture('CurbStone',2048,(u,v)=>{
 const x=(u*2)%1,t=1-(v*4)%1
 const panel=(Math.floor(u*2)+2*(3-Math.floor(v*4)))
 const dust=stain(u,v),s=mottling(u,v),j=grain(u,v),p=grit(u,v),q=mica(u,v)
 const base=([163,146,155,159,168,149,157,161])[panel]
 const joint=Math.min(x,1-x)+.009*p+.011*fault(u,v)
 const edge=Math.abs(t-.528)+.029*j+.016*p
 const fleck=q>.34?44:q<-.41?-55:0
 let b=base+22*dust+24*s+33*j+64*p+67*q+fleck+(rnd()-.5)*47
 b+=t<.487?-18+18*line(u,v):edge<.027?14:t>.87?-24:0
 b-=joint<.008?69:joint<.014?34:joint<.026?12:0
 b-=48*clamp((.503-t)*4.2)+21*clamp((t-.826)*8)
 b-=fault(u,v)+j*.54>.473?27:0
 if(panel===2||panel===5){
    const crack=Math.abs(x-.41-.026*s-.024*line(u,v)-.011*j-.018*dust)
    if(t>.43&&crack<.0015+.001*s)b-=61
 }
 if(t<.228){
    b=78+42*dust+39*s+39*j+33*p+62*q+fleck-34*t*3.6
    return [b+8,b+4,b]
 }
 return [b+3,b+1,b-3+9*dust]
})
