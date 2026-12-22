// Compare the delivered coordinates, on their original axes, to MassGIS
// spring 2025. The reference remains outside Unity. Coordinates in these
// five overlays are computed from the packed triangle stream and UVs.
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import assert from 'node:assert/strict'
import {height} from './graded-height.mjs'
const folder='output/fields-study/',cache='.cache/road-survey/',root='Unity/Assets/Resources/'
fs.mkdirSync(folder,{recursive:true});fs.mkdirSync(cache,{recursive:true})
if(!fs.existsSync('.cache/mass-ortho.json'))
 execFileSync('curl',['-fsSL','--max-time','40','https://www.arcgis.com/sharing/rest/content/items/a3bbd504c80746ac9aedc7b5ca4e0d00?f=json','-o','.cache/mass-ortho.json'])
const url=JSON.parse(fs.readFileSync('.cache/mass-ortho.json')).url
assert(url.startsWith('https://tiles.arcgis.com/'))
const file=fs.readFileSync(root+'SchoolFields.bytes')
let offset=4+file.readUInt32LE()
const {inventory,barriers,gates,buses}=JSON.parse(file.subarray(4,offset))
const tint=[null]
for(let name of ['Cinder','CourtPair','Infield','Softball']){
 const source=await loadImage(root+name+'.jpg')
 const w=source.width,h=source.height,ctx=createCanvas(w,h).getContext('2d')
 ctx.drawImage(source,0,0)
 const data=ctx.getImageData(0,0,w,h).data
 tint.push((u,v)=>{
    const at=4*(Math.min(w-1,Math.max(0,Math.floor(u*w)))+Math.min(h-1,Math.max(0,Math.floor((1-v)*h)))*w)
    return [data[at],data[at+1],data[at+2]]
 })
}
for(let rec of inventory){
 const n=rec.count*9
 rec.points=new Float32Array(n*2)
 Buffer.from(rec.points.buffer).set(file.subarray(offset,offset+n*8));offset+=n*8
}
function tile(x,z){
 const lat=(42.39-z/111090)*Math.PI/180
 return [(x/82350-72.515+180)/360*524288,(1-Math.asinh(Math.tan(lat))/Math.PI)/2*524288]
}
const N=1024
// The auditorium approach is in SchoolFields. The adjoining entrance
// plaza, colored crossing and bus lane are part of the original school.
function adjoiningSchool(m,X,Z){
 const file=fs.readFileSync(root+'Places.bytes')
 let offset=0
 for(let i=0;i<2;i++)offset+=4+file.readUInt32LE(offset)
 const n=file.readUInt32LE(offset)/8
 const a=new Float32Array(file.buffer,file.byteOffset+offset+4,2*n)
 let count=0
 for(let i=0;i<n;i+=9){
   const x=a[i],z=a[i+2],h=a[i+1]-height(x,z)
   if(h<.005||h>.14||x<195||z<1010||z>1161)continue
   const r=a[n+i],g=a[n+i+1],b=a[n+i+2]
   let color=''
   if(r===0&&g===0&&b===1)color='#2cfff08c'
   if(h<.05&&r>.46&&g>.26&&b<.102)color='#ffbb33'
   if(h<.05&&r>.6&&g>.6&&b>.55)color='#fff'
   if(Math.abs(h-.026)<.0003&&z>1110&&z<1142&&x<241){
     const rgb=[r,g,b].map(c=>Math.round(255*Math.max(0,Math.min(1,c))**(1/2.2)))
     color='rgb('+rgb.join(',')+')'
   }
   if(!color)continue
   const p=X(x),q=Z(z),u=X(a[i+3]),v=Z(a[i+5]),w=X(a[i+6]),t=Z(a[i+8])
   if(Math.max(p,u,w)<0||Math.max(q,v,t)<0||Math.min(p,u,w)>N||Math.min(q,v,t)>N)continue
   if((w-p)*(v-q)-(t-q)*(u-p)<.0001)continue
   m.fillStyle=color;m.beginPath();m.moveTo(p,q);m.lineTo(u,v);m.lineTo(w,t);m.closePath();m.fill()
   count++
 }
 assert(count>100)
 return count
}
const proof={}
for(const [key,x,z,span] of [['oval',-51,1047,211],['courts',227,469,151],['diamond',83,1231,206],['transportation',269,565,98],['eastbend',265,1088,126]]){
 if(process.argv[2]&&key!==process.argv[2])continue
 const surface=createCanvas(N,N),g=surface.getContext('2d'),mask=createCanvas(N,N),m=mask.getContext('2d')
 const scale=N/span,[u,v]=tile(x-span/2,z-span/2)
 const W=scale*360*82350/524288,H=scale/(tile(x-span/2,z-span/2+1)[1]-v)
 for(let i=Math.floor(u);i<u+N/W;i++)for(let j=Math.floor(v);j<v+N/H;j++){
  const path=cache+i+'-'+j+'.jpg'
  if(!fs.existsSync(path))execFileSync('curl',['-fsSL','--max-time','24','--retry','2',url+'/tile/19/'+j+'/'+i,'-o',path])
  g.drawImage(await loadImage(path),(i-u)*W,(j-v)*H,W+.13,H+.13)
 }
 const base=g.getImageData(0,0,N,N).data,ink=m.createImageData(N,N),out=ink.data
 const X=p=>N/2+(p-x)*scale,Z=p=>N/2+(p-z)*scale
 let sections=key==='eastbend'?adjoiningSchool(m,X,Z):0
 for(const {points:f,count,tex,walk} of inventory){
  if(walk&&key==='eastbend'){
    sections+=count
    for(let i=0;i<count*9;i+=9){
       const a=count*9+i,r=f[a],g=f[a+1],b=f[a+2]
       m.fillStyle=r>.64&&g>.4&&b<.25?'#ffbb33':r>.7&&g>.7&&b>.6?'#fff':'#2cfff08c'
       m.beginPath()
       for(let k=0;k<9;k+=3)m.lineTo(X(f[i+k]),Z(f[i+k+2]))
       m.closePath();m.fill()
    }
  }
  if(!tex||tex>4)continue
  const n=count*9
  for(let i=0;i<n;i+=9){
    const a=X(f[i]),b=Z(f[i+2]),c=X(f[i+3]),d=Z(f[i+5]),e=X(f[i+6]),l=Z(f[i+8])
    const left=Math.max(0,Math.floor(Math.min(a,c,e))),right=Math.min(N,Math.ceil(Math.max(a,c,e)))
    const top=Math.max(0,Math.floor(Math.min(b,d,l))),bottom=Math.min(N,Math.ceil(Math.max(b,d,l)))
    if(left>=right||top>=bottom)continue
    sections++
    const A=c-a,B=d-b,C=e-a,D=l-b,det=A*D-B*C
    for(let j=top;j<bottom;j++)for(let k=left;k<right;k++){
       const px=k+.5-a,py=j+.5-b,p=(px*D-py*C)/det,q=(py*A-px*B)/det
       if(p<0||q<0||p+q>1)continue
       const fuv=ch=>f[n+i+ch]*(1-p-q)+f[n+i+3+ch]*p+f[n+i+6+ch]*q
       const [r,g,blue]=tint[tex](fuv(1),fuv(2))
       const paint=r>161&&g>149&&blue>130
       if(paint)out.set([246,255,255,242],(j*N+k)*4)
       else if(tex===2||r-g>19)out.set([23,236,232,133],(j*N+k)*4)
    }
  }
 }
 // The old running surface can be classified independently by its red
 // cast. This compares surface coverage, not the exact position of paint.
 if(key==='oval'){
    let match=0,aerial=0,model=0,red=new Uint8Array(N*N)
    for(let j=0;j<N;j++)for(let i=0;i<N;i++){
      const k=4*(j*N+i)
      if(base[k]-base[k+1]>14&&base[k]-base[k+2]>8)red[j*N+i]=1
    }
    // Evaluate only the surveyed site, excluding unrelated red roofs.
    for(let j=0;j<N;j++)for(let i=0;i<N;i++){
      const a=(i-N/2)/scale,b=(j-N/2)/scale
      if(Math.abs(.97732*a-.21178*b)>89||Math.abs(.21178*a+.97732*b)>43)continue
      const k=j*N+i,seen=red[k],painted=out[4*k+3]===133
      match+=seen&&painted?1:0;model+=painted?1:0;aerial+=seen
    }
    proof.cinder={aerialRed_m2:aerial/scale**2,gameRed_m2:model/scale**2,shared_m2:match/scale**2,
      intersectionOverUnion:match/(aerial+model-match)}
 }
 if(key!=='eastbend')m.putImageData(ink,0,0)
 m.scale(scale,scale);m.translate(span/2-x,span/2-z)
 for(let [u,v,r,w,d] of barriers){
  m.save();m.translate(u,v);m.rotate(r)
  m.strokeStyle='#ffc25c';m.lineWidth=.35
  m.strokeRect(-w/2,-d/2,w,d);m.restore()
 }
 for(let [u,v] of gates){
  m.beginPath();m.arc(u,v,.92,0,Math.PI*2);m.fillStyle='#193a33';m.fill()
  m.strokeStyle='#deff70';m.lineWidth=.37;m.stroke()
 }
 for(let [u,v,r] of buses){
  m.save();m.translate(u,v);m.rotate(r);m.fillStyle='#ffa5227c';m.fillRect(-1.21,-5.37,2.42,10.74);m.restore()
 }
 proof[key]={x,z,span,sections}
 fs.writeFileSync(folder+key+'.png',surface.toBuffer('image/png'))
 fs.writeFileSync(folder+key+'-paint.png',mask.toBuffer('image/png'))
}
if(process.argv[2]){
 assert(proof[process.argv[2]])
 const prev=JSON.parse(fs.readFileSync(folder+'proof.json'))
 fs.writeFileSync(folder+'proof.json',JSON.stringify({...prev,...proof},null,2)+'\n')
}else fs.writeFileSync(folder+'proof.json',JSON.stringify(proof,null,2)+'\n')
console.log(proof)
