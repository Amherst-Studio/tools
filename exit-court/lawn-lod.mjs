import fs from 'node:fs'
import {Vector3 as V} from 'three'
import {height} from '../../scripts/graded-height.mjs'
import {createCanvas,loadImage} from '@napi-rs/canvas'
const lines=fs.readFileSync('scripts/exit-court/3515.csv','utf8').trim().split('\n')
const c=createCanvas(1920,1080).getContext('2d')
const output=[]
for(const dir of process.argv.slice(2))for(const name of ['exit-near','exit-far','exit-return']){
 const [x,z,tx,tz,H,fov,A]=lines.find(l=>l.startsWith(name+',')).split(',').slice(1).map(Number)
 const eye=new V(x,height(x,z)+H,z),aim=new V(tx,height(tx,tz)+A,tz)
 const f=aim.sub(eye).normalize(),right=f.clone().cross(new V(0,1,0)).normalize(),up=right.clone().cross(f)
 const F=540/Math.tan(fov*Math.PI/360)
 const pix=(x,z)=>{const p=new V(x,height(x,z),z).sub(eye);return [Math.round(960+F*right.dot(p)/f.dot(p)),Math.round(540-F*up.dot(p)/f.dot(p))]}
 c.drawImage(await loadImage(dir+'/'+name+'.png'),0,0)
 const lum=(x,z)=>{const [a,b]=pix(x,z),v=c.getImageData(a-2,b-2,5,5).data;let sum=0;for(let j=0;j<v.length;j+=4)sum+=.2126*v[j]+.7152*v[j+1]+.0722*v[j+2];return +(sum/25).toFixed(2)}
 const range=[]
 for(let i=0;i<=18;i++){
  const z=-403+i*.09,w=lum(143.8,z),e=lum(144.2,z)
  range.push(Math.abs(e-w))
 }
 output.push({dir,name,pixels:[pix(144,-403),pix(144,-401.38)],west:lum(143.8,-402.3),east:lum(144.2,-402.3),median:+range.sort((a,b)=>a-b)[9].toFixed(2)})
}
console.log(JSON.stringify(output,null,2))
