// Validate the local geometry, not just the number of packed faces.
import {Model} from '../../../../src/models.js'
import {height} from '../../../graded-height.mjs'
import {home9465,solids9465} from './home9465.mjs'
import survey from './record9465.json' with {type:'json'}
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const {origin:[X,Z],angle,walk,planes,features,stacks}=survey
const cos=Math.cos(angle),sin=Math.sin(angle)
const world=(u,v)=>[X+cos*u-sin*v,Z+sin*u+cos*v]
const Y=height(...world(...walk)),m=home9465(new Model())
const p=Float32Array.from(m.pos),t=Float32Array.from(m.col)
assert.equal(p.length/9,17702)
assert(t.length===p.length&&p.every(Number.isFinite)&&t.every(Number.isFinite))
const hash=createHash('sha256').update(p).update(t).digest('hex')
assert.equal(hash,'1ca8ce25d5a971be315576f5690160ea8b72b0e4aca803e30bc14d811b9abaec')
const solids=solids9465(),[[x,z,w,d,a,ring]]=solids
assert.equal(solids.length,1)
assert.equal(ring.length,36)
assert.equal(a,angle)
assert.deepEqual(ring,features[9465].xz.slice(0,-1).flat())
for(let i=0;i<ring.length;i+=2){
 const u=ring[i]-x,v=ring[i+1]-z
 assert(Math.abs(cos*u+sin*v)<w*.5&&Math.abs(cos*v-sin*u)<d*.5)
}
const fitted=new Set(),counts=new Map(),steps=new Map(),peaks=[-Infinity,-Infinity]
let fan=0,minDoubleArea=Infinity
for(let i=0;i<p.length;i+=9){
 const [a,b,c,d,e,f,g,h,j]=p.slice(i,i+9)
 const nx=(e-b)*(j-c)-(h-b)*(f-c),ny=(f-c)*(g-a)-(j-c)*(d-a),nz=(d-a)*(h-b)-(g-a)*(e-b)
 minDoubleArea=Math.min(minDoubleArea,Math.hypot(nx,ny,nz))
 const pts=[i,i+3,i+6].map(k=>[(p[k]-X)*cos+(p[k+2]-Z)*sin,p[k+1]-Y,(p[k+2]-Z)*cos-(p[k]-X)*sin])
 for(const [u,y,v]of pts)for(const [j,stack]of stacks.entries()){
  if(stack.some(([x,z])=>Math.hypot(x-u,z-v)<.41))peaks[j]=Math.max(peaks[j],y)
 }
 const tag=t[i]
 if(tag>0)continue
 assert([-6,-8,-10].includes(tag)&&t[i+3]===tag&&t[i+6]===tag)
 counts.set(tag,(counts.get(tag)||0)+1)
 if(tag===-8){assert(Math.abs(ny)<.0001);continue}
 assert(ny>0)
 if(tag===-6){
  for(const [u,y,v]of pts){
   const h=+y.toFixed(3)
   if(!steps.has(h))steps.set(h,[])
   steps.get(h).push([u,v])
  }
 }else{
  const fit=Object.entries(planes).find(([key,{abc:[a,b,c]}])=>pts.every(([u,y,v])=>Math.abs(y-u*a-v*b-c)<.0002))
  if(fit)fitted.add(fit[0])
  else {
   assert(pts.every(([u,y,v])=>u>=6.79&&u<9.80&&y>3.11&&y<3.89&&v>-.001&&v<2.56))
   fan++
  }
 }
}
assert(minDoubleArea>.0001)
assert.deepEqual([counts.get(-10),counts.get(-8),counts.get(-6)],[28,94,4])
assert.equal(fan,4)
assert.equal(fitted.size,12)
assert(Object.values(planes).every(q=>q.n>=14&&q.rms<.053))
peaks.forEach((y,i)=>assert(Math.abs(y-Math.max(...stacks[i].map(p=>p[2])))<.04))
const walkMouth=features[5122].uv.slice(1,3).map(p=>p[0]).sort((a,b)=>a-b)
assert.deepEqual([...steps.keys()],[.199,.351])
for(const corners of steps.values()){
 const u=corners.map(p=>p[0]),v=corners.map(p=>p[1])
 assert(Math.min(...u)<walkMouth[0]&&Math.max(...u)>walkMouth[1])
 assert((Math.min(...v)+Math.max(...v))*.5<-.24)
}
console.log({sha256:hash,triangles:p.length/9,minDoubleArea,planes:fitted.size,fan,peaks,stepTops:[...steps.keys()]})
