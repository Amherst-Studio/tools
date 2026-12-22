// Compare the yellow guide lines around the refuges and the
// converging tapers to every signed-player steering pose.
import {trianglePaint} from './triangle-paint.mjs'
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import rules from '../Unity/Assets/Resources/RoadRules.json' with {type:'json'}
import {clamp,inside} from '../src/geo.js'
import assert from 'node:assert/strict'
const dir='output/'+(process.argv[2]||'stripe-release')+'/'
const px=(x,z)=>[Math.round(560+(x+354.35)*11),Math.round(560+(z-937.5)*11)]
const points=read(dir+'turns.csv','utf8').trim().split(/\r?\n/).slice(1).map(line=>line.split(',').map(Number))
const pack=read('Amherst.app/Contents/Resources/Data/StreamingAssets/Amherst/paint.bin')
const [,,start,bytes]=rules.index.find(row=>row[0]===-3&&row[1]===6)
const paint=[]
for(let k=start;k<start+bytes;k+=13){
 if(pack[k]!==1)continue
 paint.push(Array.from({length:6},(_,i)=>pack.readUInt16LE(k+1+i*2)/400+(i%2?860:-436)))
}
const violations=[]
let bars=0
trianglePaint(([x,z],[u,v],w,c)=>{
 if(c!==1)return
 const dx=u-x,dz=v-z,l=dx*dx+dz*dz
 for(const t of [.1,.35,.62,.9])assert(paint.some(p=>inside(x+dx*t,z+dz*t,p)),'missing yellow segment in player at '+px(x,z))
 const mid=[(x+u)/2,(z+v)/2]
 const r=Math.sqrt(l)/2+2.4
 let closest=1e5,worst,over=0
 for(const [i,j,X,Z,yaw] of points){
   if(Math.abs(X-mid[0])>r||Math.abs(Z-mid[1])>r)continue
   const a=Math.sin(yaw),b=Math.cos(yaw)
   for(const side of [-.975,.975])for(const lead of [1.4857,-1.313]){
      const x0=X+b*side+a*lead,z0=Z+a*side-b*lead
      const t=clamp(((x0-x)*dx+(z0-z)*dz)/l)
      const d=Math.hypot(x0-x-t*dx,z0-z-t*dz)-w*.5
      if(d<.12)over++
      if(d<closest){closest=d;worst=[i,j,...px(x0,z0)]}
   }
 }
 if(over)violations.push([px(x,z),px(u,v),over,+closest.toFixed(3),worst])
 bars++
},()=>{})
console.log(bars,'paint segments;',violations.length,'near contacts')
for(const [a,b,n,g,w] of violations)console.log(a.join(),b.join(),n,g,w.join())
write(dir+'lines.json',JSON.stringify({bars,violations},null,2)+'\n')
assert.equal(violations.length,0)
