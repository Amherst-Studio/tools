// Orthogonal profiles of the same branch skeletons. Draw from our own
// leaf-spray atlas. Each cluster is 15–45 pixels high in the driving view.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {random} from '../src/geo.js'
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import assert from 'node:assert/strict'
const root='Unity/Assets/Resources/',sheet=createCanvas(1024,1024),g=sheet.getContext('2d')
const source=await loadImage(read(root+'northern_foliage.png'))
const tile=createCanvas(256,256),p=tile.getContext('2d')
const tones=[0,5,2,1,4,3,6,7]
for(let i=0;i<8;i++){
 const pine=i>=6,r=random(24891+138137*i),type=tones[i]
 const limbs=[],clouds=[]
 const lean=15*r()-7
 function along(t){return [Math.sin(t*4+i)*3+t*lean,8+225*t,Math.cos(4.5*t+i)*4-t*lean*.5]}
 for(let j=0;j<20;j++)limbs.push([along(j/20),along((j+1)/20),6-.26*j])
 const n=pine?49:37
 for(let k=0;k<n;k++){
   const a=k*2.39996+1.8*r(),t=k/n,s=pine?.13+.81*t:.21+.65*t
   const foot=along(s),rad=pine?86*(1-.9*t):80*(.69+.31*Math.sin(4*t))*(1-.65*t**5)
   const span=rad*(.43+.55*r()),tilt=pine?9+16*r():24+27*r()+20*(1-t)
   const tip=[foot[0]+Math.sin(a)*span,Math.min(228,foot[1]+tilt),foot[2]+Math.cos(a)*span]
   const crook=[foot[0]*.6+tip[0]*.4,foot[1]+.28*tilt,foot[2]*.6+tip[2]*.4]
   limbs.push([foot,crook,pine?1.7:2.9],[crook,tip,1.4])
   for(let q=0;q<(pine?4:6);q++){
      const m=.38+r()*.69
      const x=foot[0]+m*(tip[0]-foot[0])+r()*20-10,y=foot[1]+m*tilt+(r()-.5)*21,z=foot[2]+m*(tip[2]-foot[2])+r()*22-11
      const h=(pine?47:52)*(1.2-.41*t)*(.71+r()*.57)
      clouds.push({v:[x,Math.min(212,y),z],a:a+.98*(r()-.5),tip:h,col:((pine?6+(k%2):q!==0?type:(type===4?1:5))+(q%2)*8),b:r()-.5})
   }
 }
 for(let side=0;side<2;side++){
   const X=v=>128+v[side*2],Y=v=>256-v[1],Z=v=>v[(1-side)*2]
   p.clearRect(0,0,256,256);p.strokeStyle=pine?'#383730':'#51483d';p.lineCap='round'
   for(const [a,b,w]of limbs){
      p.lineWidth=w;p.beginPath();p.moveTo(X(a),Y(a));p.lineTo(X(b),Y(b));p.stroke()
   }
   const pile=clouds.slice().sort((a,b)=>Z(a.v)-Z(b.v))
   for(const f of pile){
      const t=side===0?Math.sin(f.a):Math.cos(f.a)
      p.save();p.translate(X(f.v),Y(f.v));p.rotate(t*(pine?1.68:.83)+f.b*.87)
      const l=f.tip
      p.drawImage(source,f.col%4*512,(f.col>>2)*512,512,512,-.55*l,-.65*l,1.10*l,l)
      p.restore()
   }
   // Dappled interior occlusion and a darker skirt, with an empty
   // gutter for alpha-tested mips around neighbouring profiles.
   const img=p.getImageData(0,0,256,256),pixels=img.data
   let cover=0
   for(let y=0;y<256;y++)for(let x=0;x<256;x++){
     const k=(x+y*256)*4
     if(!pixels[k+3])continue
     const d=Math.min(x,255-x,y,255-y)
     pixels[k+3]*=Math.max(0,Math.min(1,(d-7)/8))
     if(pixels[k+3]>107)cover++
     const bounce=.96-.37*y/256+.054*Math.sin(x*.108+y*.17)+.042*Math.cos(x*.22-y*.11)
     for(let j=0;j<3;j++)pixels[k+j]*=bounce
   }
   assert(cover>7800&&cover<48000,'check coverage '+cover)
   const id=i+8*side
   g.putImageData(img,(id%4)*256,(id>>2)*256)
   console.log(id,(cover/65536).toFixed(3))
 }
}
write(root+'Woodline.png',sheet.toBuffer('image/png'))
