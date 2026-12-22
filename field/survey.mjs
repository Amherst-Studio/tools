// Source tiles already mounted. Sample panchromatic brightness, keep only geometric measurements.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const hash={},tileMap=new Map()
const tile=(x,z)=>[(x/82350-72.515+180)*524288/360,(1-Math.asinh(Math.tan((42.39-z/111090)*Math.PI/180))/Math.PI)*262144]
const [L,T]=tile(26,293).map(Math.floor),[R,B]=tile(58,320).map(Math.floor)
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
const box=(x0,z0,x1,z1,s=.05)=>Array.from({length:Math.round((z1-z0)/s)+1},(_,j)=>Array.from({length:Math.round((x1-x0)/s)+1},(_,i)=>[x0+i*s,z0+j*s,at(x0+i*s,z0+j*s)]))
if(process.argv[2]==='--brief'){
 for(let r of box(33,305.2,50.25,310.2,.2)) console.log(r[0][1].toFixed(1),r.map(([x,z,g])=>' .:-=+ocO#@'[Math.max(0,Math.min(10,Math.floor((g-114)/13)))]).join(''))
}
function series(a,b,f,s=.01){return Array.from({length:1+Math.round((b-a)/s)},(_,i)=>[a+s*i,f(a+s*i)])}
const mean=arr=>arr.reduce((a,v)=>a+v,0)/arr.length
const a=.073, len=Math.hypot(1,a), C=1/len,S=a/len
const local=(h,k)=>[41.35+C*h-S*k,307.55+S*h+C*k]
const sample=(h,k)=>at(...local(h,k))
const along=series(-7,7,h=>mean(series(-.68,.68,k=>sample(h,k),.04).map(p=>p[1])))
const peaks=q=>q.filter((p,i)=>i>1&&i<q.length-2&&q[i-1][1]<p[1]&&q[i+1][1]<=p[1])
if(process.argv[2]==='--probe'){
 console.log(peaks(along).map(([h,y])=>[h,...local(h,0),y].map(v=>+v.toFixed(2))))
 for(let h=-6;h<=6;h+=.5){
  const p=series(-2,2,k=>mean([-.12,0,.12].map(t=>sample(h+t,k))),.02)
  const r=peaks(p).filter(([k,y])=>Math.abs(k)>.7&&y>170)
  console.log(h,r.map(q=>q.map(v=>+v.toFixed(2))))
 }
}
