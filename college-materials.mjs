// Two original tiling surfaces. Vary block sizes, chipped edges and
// mineral grain independently, preserving consistent scale at every seam.
import {createCanvas} from '@napi-rs/canvas'
import {writeFileSync} from 'node:fs'
import {random} from '../src/geo.js'
export function stoneMaps(){
 const N=1024,r=random(1504713)
 const canvas=createCanvas(N,N),brush=canvas.getContext('2d')
 const field=brush.createImageData(N,N),pixels=field.data
 const tiles=Float32Array.from({length:512*512},()=>r()-.5)
 function noise(x,y,w){
   const X=x/w,Y=y/w,i=X|0,j=Y|0,k=N/w-1,u=X-i,v=Y-j
   const a=i&k,b=(i+1)&k,c=(j&k)*512,d=((j+1)&k)*512
   return (1-v)*(tiles[a+c]*(1-u)+tiles[b+c]*u)+v*(tiles[a+d]*(1-u)+tiles[b+d]*u)
 }
 for(const stone of [true,false]){
   const rows=stone?[77,47,58,97,64,84,45,53,68,82,55,40,91,64,55,44]:Array(16).fill(64)
   let top=0
   for(const h0 of rows){
     const h=top+h0>N||h0===rows.at(-1)&&top>N-65?N-top:h0
     let left=0,offset=stone?Math.floor(r()*N):top%128
     while(left<N){
       let w=stone?Math.floor((.83+r()*1.78)*h):128
       if(stone&&N-left-w<52)w=N-left
       const fade=(r()-.5)*(stone?51:23),warm=(r()-.42)*(stone?21:9)
       for(let j=0;j<h;j++)for(let i=0;i<w;i++){
         const x=(i+left+offset)%N,y=j+top,t=(x+y*N)*4
         const cloud=noise(x,y,64),spots=noise(x,y,16),cut=noise(x,y,4),flake=noise(x,y,2)
         const edge=Math.min(j,i,h-1-j,w-1-i)+(stone?3.4*cut+2*flake:0)
         let l=fade+(r()-.5)*18+cloud*27+spots*17
         if(stone){
           l+=cut*29+flake*24+noise(x,y,8)*29
           l-=Math.max(0,spots+cut+.4*cloud-.37)*42
           if(edge<1.4)l=-65+cut*41+spots*16+r()*18
           else if(edge<4.5)l+=(j<5||i<5?25:-32)*(1.3-.14*edge)
         }else{
           l+=cut*10+flake*9
           if(edge<.7)l-=36
           if(x%512<13||y%512<13)l+=34
         }
         pixels[t]=(stone?169:166)+l+warm
         pixels[t+1]=(stone?164:143)+l
         pixels[t+2]=(stone?154:129)+l-warm*.74
         pixels[t+3]=255
       }
       left+=w
     }
     top+=h
   }
   if(top!==N)throw Error('stone height '+top)
   brush.putImageData(field,0,0)
   writeFileSync('Unity/Assets/Resources/'+(stone?'ChapelStone':'LibraryPavers')+'.png',canvas.toBuffer('image/png'))
 }
}
