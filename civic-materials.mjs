// Original tileable pressed brick, overlap clay shingles, and dark rolled
// aggregate for North Common. Millimetre courses projected in the hall frame.
import {createCanvas} from '@napi-rs/canvas'
import {random} from '../src/geo.js'
import {writeFileSync} from 'node:fs'
const n=1024,rng=random(18890121)
const src=Float32Array.from({length:n*n},()=>rng()-.5)
const sample=(x,y)=>src[(x&(n-1))+((y&(n-1))*n)]
const noise=(u,v,d)=>{
 const x=Math.floor(u/d),y=Math.floor(v/d),a=u/d-x,b=v/d-y
 const s=(n/d)-1
 const k=(i,j)=>sample((i&s)*d,(j&s)*d)
 return (k(x,y)*(1-a)+k(x+1,y)*a)*(1-b)+(k(x,y+1)*(1-a)+k(x+1,y+1)*a)*b
}
for(const kind of ['HallBrick','HallTile','CommonWalk','Membrane','GraniteBand']){
 const canvas=createCanvas(n,n),ctx=canvas.getContext('2d')
 const image=ctx.createImageData(n,n),data=image.data
 for(let v=0;v<n;v++)for(let u=0;u<n;u++){
   const m=(u+v*n)*4,g=sample(u,v),p=noise(u,v,2),film=noise(u,v,32),salt=noise(u,v,8),cloud=noise(u,v,128)
   const fast=15*g+20*p+9*salt,slow=13*film+12*cloud
   let col,l
   if(kind==='HallBrick'){
      const x=u+.91*p+1.17*salt,y=v+.84*p+.91*salt
      const j=Math.floor(y/32),i=Math.floor((x+(j&1)*64)/128)
      const tint=sample((i&7)+160,(j&31)+520),red=sample((i&7)+461,(j&31)+650)
      const sx=x+(j&1)*64-128*i,sy=y-32*j
      const gap=Math.min(sx,128-sx,sy,32-sy)+.48*g
      l=fast+slow+23*tint
      col=[151+17*red,73-5*red,59-9*red]
      if(gap<1.42){col=[153,119,99];l=1.31*fast+slow}
      else if(gap<2.3)l+=sy<3?-29:sy>29?18:-12
      if(g>.41&&p>.13)l-=24
   }else if(kind==='HallTile'){
      const j=v>>6,xx=(u+(j%2)*32)%1024,i=xx>>6
      const tint=sample(i+430,j+412),sx=xx%64,sy=v%64
      col=[147+tint*25,77+tint*26,56+tint*24]
      l=fast+slow+12*salt+16*Math.sin(2*Math.PI*sx/64)*film
      l-=Math.exp(-sy*.21)*66+Math.max(0,1-Math.min(sx,64-sx)*.46)*29
      if(sy>=62)l+=13
      if(sx<1.32)l-=19
   }else if(kind==='Membrane'){
      // 9.75 m repeat with six lapped courses of weathered membrane.
      const row=Math.floor(v*6/n),seam=(v*6/n-row)*n/6,edge=(u+row*413)%1024
      const patch=sample(row+121,77)
      l=slow*1.28+fast*.62+12*patch+19*cloud+10*noise(u,v,256)
      l-=Math.max(0,1-seam/13)*24+Math.max(0,1-edge/23)*21
      if(seam<2.3||edge<3)l-=19
      if(seam>2.4&&seam<4.5)l+=16
      if(cloud+film*.69<-.26)l-=9+13*salt
      if(u>=610&&u<727&&v>=492&&v<552)l-=13
      col=[193,191,184]
   }else if(kind==='GraniteBand'){
      // 31 x 15.5 cm running bond. Narrow dark joints, mineral flecks.
      const j=Math.floor(v/64),i=(Math.floor((u+64*(j&1))/128)&7)
      const sx=(u+64*(j&1))%128,sy=v%64
      const edge=Math.min(sx,128-sx,sy,64-sy)+1.58*g+1.03*p
      l=1.42*fast+slow+26*sample(i+16,j+132)+9*salt
      if(edge<1.98)l-=46
      else if(edge<3.9)l+=18
      col=[165,154,137]
   }else{
      col=[71,70,66]
      l=1.8*fast+.82*slow+salt*9
      if(g>.33&&p>.11)l+=53
      if(g<-.39&&p<-.07)l-=23
   }
   for(let j=0;j<3;j++)data[m+j]=Math.max(0,Math.min(255,col[j]+l))
   data[m+3]=255
 }
 ctx.putImageData(image,0,0)
 writeFileSync('Unity/Assets/Resources/'+kind+'.png',canvas.toBuffer('image/png'))
}
