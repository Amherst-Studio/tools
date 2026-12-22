// Source tiles already mounted. Sample panchromatic brightness, keep only geometric measurements.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const hash={},tileMap=new Map()
const tile=(x,z)=>[(x/82350-72.515+180)*524288/360,(1-Math.asinh(Math.tan((42.39-z/111090)*Math.PI/180))/Math.PI)*262144]
const [L,T]=tile(26,267).map(Math.floor),[R,B]=tile(68,352).map(Math.floor)
const W=(R-L+1)*256,H=(B-T+1)*256
const g=createCanvas(W,H).getContext('2d')
for(let i=L;i<=R;i++)for(let j=T;j<=B;j++){
 const k=i+'-'+j, b=readFileSync('.cache/road-survey/'+k+'.jpg')
 hash[k]=createHash('sha256').update(b).digest('hex')
 g.drawImage(await loadImage(b),(i-L)*256,(j-T)*256)
}
const b=g.getImageData(0,0,W,H).data
const y=(i,j)=>(b[4*(i+j*W)]+2*b[4*(i+j*W)+1]+b[4*(i+j*W)+2])*.25
function at(x,z){
 const [u,v]=tile(x,z),i=(u-L)*256-.5,j=(v-T)*256-.5
 const x0=Math.floor(i),z0=Math.floor(j),h=i-x0,f=j-z0
 return (y(x0,z0)*(1-h)+y(x0+1,z0)*h)*(1-f)+(y(x0,z0+1)*(1-h)+y(x0+1,z0+1)*h)*f
}
const lines=[]
for(let z=270;z<348;z+=.25)for(let x=29;x<65;x+=.25){
 const [u,v]=tile(x,z),i=Math.floor((u-L)*256),j=Math.floor((v-T)*256),p=4*(i+j*W)
 lines.push([x,z,b[p],b[p+1],b[p+2]])
}
console.log(JSON.stringify({hash,lines}))
