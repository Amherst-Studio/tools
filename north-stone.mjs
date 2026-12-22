// Original tablet shapes. AMH.802 gives material, orientation and style by
// section, but does not identify every plot. Use ornament, no personal text.
import {createCanvas} from '@napi-rs/canvas'
import {random} from '../src/geo.js'
import {Model} from '../src/models.js'

export function stoneTexture(){
 const rand=random(188204)
 const sheet=createCanvas(1024,1024),g=sheet.getContext('2d')
 const colors=['#bcb6a5','#adaeaa','#c9c7b9','#9b8371','#827b71','#847d77','#d4cbb9','#787872',
    '#bdbab3','#c6beb2','#757879','#b2b0a6','#e4dfcb','#403f37','#6c5746','#9c9b91']
 for(let id=0;id<16;id++){
   g.save()
   g.translate(id%4*256,(id>>2)*256)
   g.beginPath();g.rect(0,0,256,256);g.clip()
   g.fillStyle=colors[id];g.fillRect(0,0,256,256)
   for(let i=0;i<420;i++){
     let x=rand()*256,y=rand()*256,s=rand()**3*50+5
     let spot=g.createRadialGradient(x,y,0,x,y,s)
     spot.addColorStop(0,rand()<.4?'#fff4cb16':'#392f2017');spot.addColorStop(1,'#342e2400')
     g.fillStyle=spot;g.fillRect(x-s,y-s,2*s,2*s)
   }
   for(let i=0;i<14000;i++){
      g.fillStyle=['#211f2048','#30343055','#fcf8ed65','#fef5e247'][i%4]
      g.fillRect(rand()*256,rand()*256,.44+rand()*1.6,(id===12||id===14)?rand()*23:rand()*1.68)
   }
   if(id<8){
     let shade=g.createLinearGradient(0,0,0,256)
     shade.addColorStop(0,'#efddce30');shade.addColorStop(.52,'#524c3a07');shade.addColorStop(1,'#372f21ba')
     g.fillStyle=shade;g.fillRect(0,0,256,256)
     for(let i=0;i<94;i++){
       const x=rand()*256,y=rand()**.62*256
       for(let j=0;j<19;j++){
          g.fillStyle=rand()<.59?'#4c513e66':'#c2c19a8c'
          g.fillRect(x+rand()*11,y+rand()*6,rand()*3,rand()*2.4)
       }
     }
     // Beveled cartouche, fan, leaves and horizontal stone cuts.
     for(const offset of [1.45,0]){
       g.save();g.translate(0,offset)
       g.lineWidth=1.65;g.strokeStyle=offset?'#fef3db9a':'#302f2bd9'
       g.beginPath();g.moveTo(34,211);g.lineTo(34,77)
       g.quadraticCurveTo(128,21,222,77);g.lineTo(222,211);g.stroke()
       g.beginPath();g.arc(128,81,12,0,Math.PI*2);g.stroke()
       for(const s of [-1,1]){
         g.beginPath();g.moveTo(128,96);g.quadraticCurveTo(128+s*26,72,128+s*63,85);g.stroke()
         for(let i=1;i<6;i++){
           g.beginPath();g.ellipse(128+s*(17+i*7),85-(i%2?3:-3),5,1.7,(i%2?-.8:.8)*s,0,6.29);g.stroke()
         }
       }
       for(let i=0;i<6;i++){
         let n=(i*7+id)%11*3+33,y=113+i*14.5
         g.beginPath();g.moveTo(128-n,y);g.lineTo(128+n,y);g.stroke()
       }
       g.restore()
     }
   }
   g.restore()
 }
 return sheet.toBuffer('image/png')
}
export class Dressed extends Model{
 constructor(){super();this.st=[]}
 tri(a,b,c,id){
   const norm=(p,q,r,s)=>(b[p]-a[p])*(c[q]-a[q])-(b[r]-a[r])*(c[s]-a[s])
   const n=[Math.abs(norm(1,2,2,1)),Math.abs(norm(0,2,2,0)),Math.abs(norm(0,1,1,0))]
   const side=n.indexOf(Math.max(...n))
   for(const p of [a,b,c]){
     this.pos.push(...this.point(...p))
     const u=p[3]??.5+.45*Math.sin(2.72*p[side===0?2:0]+.11*p[1])
     const v=p[4]??.5+.45*Math.sin(1.84*p[side===1?2:1])
     this.st.push((id%4+.035+.93*u)*.25,(3-(id>>2)+.035+.93*v)*.25)
   }
 }
 data(){return Buffer.from(new Float32Array(this.pos.concat(this.st)).buffer)}
}
export function carving(id){
 const m=new Dressed(),k=id%8+8
 // A unit footprint and unit height, scaled by the measured cluster in the player.
 const step=(w,y,h,d=w,i=k)=>m.box(0,(y+h)/2,0,w,h-y,d,i)
 step(1,-.18,.13,1,id%2?15:9)
 step(.93,.13,.161,.9,10)
 if(id>=8){
   step(.85,.161,.296,.85,8)
   step(.775,.296,.338,.77,10)
   step(.9,.338,.377,.895,8)
   function lift(a,b,y,Y){
     const p=(i,r,w)=>[Math.sin(i*Math.PI/2+Math.PI*.25)*r,w,Math.cos(i*Math.PI/2+Math.PI*.25)*r]
     for(let i=0;i<4;i++){
       const l=p(i,a,y),r=p(i+1,a,y)
       if(b)m.quad(l,r,p(i+1,b,Y),p(i,b,Y),k)
       else m.tri(l,r,[0,Y,0],k)
     }
   }
   if(id===8||id===10){
     lift(.435,.29,.377,.911);lift(.29,0,.911,1)
   }else{
     lift(.46,.395,.377,.72)
     step(.68,.72,.768,.68,8);step(.74,.768,.811,.74,9)
     if(id===9)lift(.5,0,.811,1)
     else{
       m.rod([0,.811,0],[0,.88,0],.22,.15,8,14)
       m.rod([0,.88,0],[0,.953,0],.15,.29,9,14)
       m.rod([0,.953,0],[0,1,0],.29,0,8,14)
     }
   }
   // Faceted ledge below the shaft.
   step(.67,.162,.33,.9,8)
   return m
 }
 // Extrude a shoulder profile with rounded or stepped crown and a chamfer.
 const outline=[[-.42,.161],[.42,.161]]
 if(id===0||id===3||id===6){
   outline.push([.42,.77],[.38,.81],[.32,.81])
   for(let i=0;i<=12;i++)outline.push([Math.cos(i*Math.PI/12)*.30,.81+.19*Math.sin(i*Math.PI/12)])
   outline.push([-.32,.81],[-.38,.81],[-.42,.77])
 }else if(id===2||id===5)outline.push([.42,.91],[.34,.964],[0,1],[-.34,.964],[-.42,.91])
 else if(id===1)outline.push([.42,.845],[.32,.845],[.31,.913],[.235,.913],[.16,1],[-.16,1],[-.235,.913],[-.31,.913],[-.32,.845],[-.42,.845])
 else outline.push([.42,.98],[.39,1],[-.39,1],[-.42,.98])
 const p=(i,t)=>{
   const [a,b]=outline[i%outline.length],inset=Math.abs(t)>.2?1:0
   return [a*(1-inset*.037),b*(1-inset*.023),t,a/.84+.5,(b-.161)/.84]
 }
 for(let i=0;i<outline.length;i++){
   const a=p(i,.236),b=p(i+1,.236)
   m.tri(a,b,[0,.56,.236,.5,.475],id)
   m.tri(p(i+1,-.236),p(i,-.236),[0,.56,-.236,.5,.475],k)
   for(const [z,Z] of [[-.236,-.19],[-.19,.19],[.19,.236]])m.quad(p(i,z),p(i+1,z),p(i+1,Z),p(i,Z),k)
 }
 return m
}
