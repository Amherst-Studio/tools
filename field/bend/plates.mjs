// CPU geometry review only. Orthographic projections of actual Float32
// positions and swatches. Material keys use plain diagnostic colours.
// No HDRP, GI, native lighting, normal maps or gameplay claims.
import {readFileSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createCanvas} from '@napi-rs/canvas'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const use=file=>import(pathToFileURL(resolve(file)))
const {Model}=await use('src/models.js')
const {record,home4591,openings,ground}=await use('scripts/field/bend/house.mjs')
const {sash}=await use('scripts/field/bend/sash.mjs')
const {approach4591}=await use('scripts/field/bend/entry.mjs')
const far=process.argv.includes('--far'),detail=!far
const m=new Model(),ranges=home4591(m,detail)
sash(m,detail);ranges.sash=m.pos.length/9
approach4591(m,detail);ranges.entry=m.pos.length/9
const points=Float32Array.from(m.pos),tags=Float32Array.from(m.col)
const buf=Buffer.concat([Buffer.from(points.buffer),Buffer.from(tags.buffer)])
const id=createHash('sha256').update(buf).digest('hex')
console.log({ranges,detail,id})
const packed=process.argv.indexOf('--packet')
// If a player data source is available, require byte-for-byte identity of
// each authored stream before producing plates. Components may be grouped
// separately, but no rounded variants or simplified proxies are accepted.
if(packed>=0){
 const raw=readFileSync(process.argv[packed+1])
 let j=0
 for(const k of [ranges.end,ranges.sash,ranges.entry]){
   for(const off of [0,buf.length/2]){
     const fragment=buf.subarray(off+j*36,off+k*36)
     assert(raw.indexOf(fragment)!==-1,'No exact triangle run at '+j)
   }
   j=k
 }
 console.log('All three authored XYZ and material streams occur in the supplied data.')
}
const glassHits=new Map(),measure=process.argv.includes('--measure')
const output=process.argv[2]
assert(output&&!output.startsWith('-'))
const c=Math.cos(record.yaw),s=Math.sin(record.yaw),n=points.length/9
const tri=[],palette={
 '-1':[153,154,145],'-10':[80,75,74],'-8':[60,83,98],'-15':[145,141,132],'-30':[166,160,152]
}
const add=(a,b,t)=>a.map((x,i)=>x+t*b[i])
const dot=(u,v)=>u[0]*v[0]+u[1]*v[1]+u[2]*v[2]
const cross=([a,b,c],[d,e,f])=>[b*f-c*e,c*d-a*f,a*e-b*d]
const unit=a=>a.map(x=>x/Math.hypot(...a))
const gamma=x=>255*(x<=.0031308?12.92*x:1.055*Math.pow(x,1/2.4)-.055)
for(let i=0;i<n;i++){
 const vertices=[0,3,6].map(t=>{
    const k=i*9+t,X=points[k]-record.x,Z=points[k+2]-record.z
    return [X*c+Z*s,points[k+1]-record.base,Z*c-X*s]
 })
 const [a,b,d]=vertices,u=add(b,a,-1),v=add(d,a,-1),N=unit(cross(u,v))
 const k=i*9,tag=tags[k]<0?tags[k]:0
 const glass=tags[k]===1&&tags[k+1]===1&&tags[k+2]===0
 const rgb=glass?[56,77,93]:palette[tag]??[0,1,2].map(j=>gamma((tags[k+j]+tags[k+3+j]+tags[k+6+j])/3))
 tri.push({vertices,N,rgb,tag})
}
const transform=(angle,tilt)=>{
 const rad=Math.PI/180,ca=Math.cos(angle*rad),sa=Math.sin(angle*rad),e=tilt*rad
 const depth=[sa*Math.cos(e),Math.sin(e),ca*Math.cos(e)],right=[ca,0,-sa],up=cross(depth,right)
 return {depth,right,up}
}
function plate(name,angle,tilt,w=1240,h=700,span=24.1,target=[1.33,4.45,-1.59]){
 const {depth,right,up}=transform(angle,tilt)
 const coeff=w/span,S=2,W=w*S,H=h*S,count=W*H
 const z=new Float32Array(count).fill(-1e6),hit=new Int32Array(count).fill(-1)
 const toView=p=>{
    const d=add(p,target,-1)
    return [W/2+dot(d,right)*coeff*S,H/2-dot(d,up)*coeff*S,dot(d,depth)]
 }
 const colors=[],areas=[]
 const sun=unit(add(add(depth,up,.91),right,-.51))
 for(const [j,{vertices,N,rgb}]of tri.entries()){
  const [a,b,d]=vertices.map(toView),u=add(b,a,-1),v=add(d,a,-1)
  const det=u[0]*v[1]-u[1]*v[0]
  if(Math.abs(det)<1e-9)continue
  areas[j]=Math.abs(det)*.5
  const l=Math.max(0,Math.floor(Math.min(a[0],b[0],d[0]))),r=Math.min(W-1,Math.ceil(Math.max(a[0],b[0],d[0])))
  const t=Math.max(0,Math.floor(Math.min(a[1],b[1],d[1]))),q=Math.min(H-1,Math.ceil(Math.max(a[1],b[1],d[1])))
  const normal=dot(N,depth)>0?N:N.map(v=>-v)
  const shade=.60+.45*Math.max(0,dot(sun,normal))+.055*normal[1]
  colors[j]=rgb.map(x=>x*shade)
  for(let y=t;y<=q;y++)for(let x=l;x<=r;x++){
     const X=x+.5-a[0],Y=y+.5-a[1]
     const U=(X*v[1]-Y*v[0])/det,V=(u[0]*Y-u[1]*X)/det
     if(U<0||V<0||U+V>1)continue
     const k=x+y*W,Y0=a[2]+U*u[2]+V*v[2]
     if(Y0<=z[k])continue
     if(!measure&&(vertices[0][1]<1.2||vertices[1][1]<1.2||vertices[2][1]<1.2)){
       const X=target[0]+(x+.5-W/2)/(coeff*S)*right[0]+(H/2-y-.5)/(coeff*S)*up[0]+Y0*depth[0]
       const Y=target[1]+(H/2-y-.5)/(coeff*S)*up[1]+Y0*depth[1]
       const Z=target[2]+(x+.5-W/2)/(coeff*S)*right[2]+(H/2-y-.5)/(coeff*S)*up[2]+Y0*depth[2]
       if(Y<ground(X,Z))continue
     }
     z[k]=Y0;hit[k]=j
  }
 }
 if(!tilt){
   const coverage=new Map()
   for(const j of hit)if(j>=0&&tri[j].tag===-8)coverage.set(j,1+(coverage.get(j)||0))
   for(const [id,n] of coverage)if(Math.abs(dot(tri[id].N,depth))>.95)
     glassHits.set(id,Math.max(n/areas[id],glassHits.get(id)||0))
 }
 if(measure)return
 const cv=createCanvas(W,H),ctx=cv.getContext('2d'),img=ctx.createImageData(W,H),p=img.data
 const stats={}
 for(let k=0;k<count;k++){
   const j=hit[k],rgb=j<0?[226,231,233]:colors[j]
   const ambient=j<0?1:1-.078*((z[k-5]>.075+z[k])+(z[k-W*5]>.075+z[k])+(z[k+W*5]>.075+z[k])+(z[k+5]>.075+z[k]))
   p[k*4]=rgb[0]*ambient;p[k*4+1]=rgb[1]*ambient;p[k*4+2]=rgb[2]*ambient;p[k*4+3]=255
   if(j>=0&&tri[j].tag===-8)stats[j]=(stats[j]||0)+1
 }
 ctx.putImageData(img,0,0)
 const dst=createCanvas(w,h),q=dst.getContext('2d')
 q.imageSmoothingQuality='high';q.drawImage(cv,0,0,w,h)
 writeFileSync(join(output,name+(far?'-far':'')+'.png'),dst.toBuffer('image/png'),{flag:'wx'})
 console.log(name,'shown glass triangles',Object.keys(stats).length)
}
if(process.argv.includes('--probe')){
plate('roof',39,34,1440,1030,29)
plate('shoulder',39,34,760,670,4.4,[10.94,9.31,-2.5])
plate('behind',146,34,760,670,5.5,[10.94,9.31,-2.5])
}else{
plate('front',0,0,1240,794,24.1,[1.33,5,-1.59])
plate('back',180,0,1240,794,24.1,[1.33,5,-1.59])
plate('east',90,0,1070,786,21.4,[1.33,5,-1.59])
plate('west',-90,0,1070,786,21.4,[1.33,5,-1.59])
const expected=openings.filter(t=>t.type==='window').length*2
const ratios=[...glassHits.values()].sort((a,b)=>a-b)
console.log('Glass triangles visible from the exterior',glassHits.size,'of',expected,
 'minimum and median projected exposure',ratios[0],ratios[Math.floor(ratios.length/2)])
assert.equal(glassHits.size,expected)
if(!measure)plate('face',39,34,1290,1030,31.5,[1.33,4.6,-1.59])
if(!measure)plate('rear',-149,25,1440,1030,29)
}
