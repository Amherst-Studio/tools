// Offline 4591 entry geometry check. Run from repository root with a fresh
// existing output directory as argv[2]. No player, GPU or renderer assets.
// Exact study model, camera, nominal grade and triangle streams. Flat material
// keys and simple diffuse shading for diagnosis. No HDRP or native lighting.
import {readFileSync as read,writeFileSync as write}from'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve,join}from'node:path'
import {createCanvas}from'@napi-rs/canvas'
import assert from'node:assert/strict'
const out=process.argv[2];assert(out,'output directory')
const use=file=>import(pathToFileURL(resolve(file)))
const stage=file=>use('scripts/field/bend/'+file+'.mjs')
process.argv[2]='entry'
await stage('study')
const {Model}=await use('src/models.js')
const {loopSites}=await use('scripts/loop-sites.mjs')
const {height}=await use('scripts/graded-height.mjs')
const {loopApron,terrainPatch}=await use('scripts/hillside.mjs')
const {record,home4591,openings,ground,world}=await stage('house')
const {approach4591,lot4591}=await stage('entry')
const {sash}=await stage('sash')
const drive=loopSites.get('723.7,-1126.1').drive
assert.equal(drive.surface.id,1090);assert.deepEqual(drive.surface.ring,lot4591.ring)
const {walk}=drive.surface
const m=new Model()
home4591(m);sash(m);const beforeEntry=m.pos.length/9;approach4591(m)
const pos=()=>m.pos.length/9
const house=pos()
loopApron(m,drive);const apron=pos()
for(const tri of walk.triangles)terrainPatch(m,tri,.036,(mesh,pts)=>{
 for(const [x,y,z]of pts){mesh.pos.push(x,y,z);mesh.col.push(-17,x/3.4,z/3.4)}
})
const path=pos(),point=([x,z],y)=>[x,height(x,z)+y,z]
m.frame()
let bad=0
for(let i=0;i<walk.ring.length;i++){
 const a=walk.ring[i],b=walk.ring[(i+1)%walk.ring.length]
 m.quad(point(a,-.039),point(a,.036),point(b,.036),point(b,-.039),'#857f77')
 for(let j=1;j<50;j++){
   const [x,z]=a.map((v,k)=>v+(b[k]-v)*j/50)
   bad=Math.max(bad,Math.abs(height(...a)*(1-j/50)+height(...b)*j/50-height(x,z)))
 }
}
const cheek=pos()
for(let x=696;x<=744;x+=3)for(let z=-1146;z<=-1101;z+=3){
 const [a,b,c,d]=[[x,z],[x+3,z],[x,z+3],[x+3,z+3]].map(q=>point(q,0))
 m.tri(a,c,b,'#838967');m.tri(c,d,b,'#838967')
}
const [door,garage]=openings
const p=Float32Array.from(m.pos),col=Float32Array.from(m.col)
const face=i=>[0,3,6].map(k=>Array.from(p.subarray(i*9+k,i*9+k+3)))
function surface(x,z,a,b){
 for(let i=a;i<b;i++){
  const [A,B,C]=face(i)
  const dx=B[0]-A[0],dz=B[2]-A[2],ux=C[0]-A[0],uz=C[2]-A[2],d=dx*uz-dz*ux
  const u=((x-A[0])*uz-(z-A[2])*ux)/d,v=((z-A[2])*dx-(x-A[0])*dz)/d
  if(u>=-.00005&&v>=-.00005&&u+v<=1.00005)return A[1]+u*(B[1]-A[1])+v*(C[1]-A[1])
 }
}
const samples=[]
for(let i=0;i<=278;i++){
 const t=-.695+i*.005,[x,z]=world(door.u+t,door.v+.72)
 const y=surface(x,z,apron,path)
 samples.push([t,y===undefined?null:record.base+door.y-y])
}
const supported=samples.filter(q=>q[1]!=null)
console.log('Counts',{house,drive:apron-house,walk:path-apron,cheek:cheek-path,grade:pos()-cheek})
console.log('Step toe',{points:samples.length,onWalk:supported.length,limits:[supported[0][0],supported.at(-1)[0]],central:samples[139][1],min:Math.min(...supported.map(q=>q[1])),max:Math.max(...supported.map(q=>q[1])),worstRawCheek:bad})
// Independent continuous support check. Intersect the actual front edge
// of the packed step cap with each packed walk triangle, then join intervals.
assert.equal(col[9*beforeEntry],-30)
const [,A,B]=face(beforeEntry),intervals=[]
for(let j=apron;j<path;j++){
 const t=face(j)
 let low=0,high=1
 for(let k=0;k<3;k++){
  const a=t[k],b=t[(k+1)%3]
  const side=q=>(q[0]-a[0])*(b[2]-a[2])-(q[2]-a[2])*(b[0]-a[0])
  const x=side(A),y=side(B)
  if(x<0&&y<0){low=2;break}
  if(x<0)low=Math.max(low,x/(x-y))
  if(y<0)high=Math.min(high,x/(x-y))
 }
 if(high>low)intervals.push([low,high])
}
intervals.sort((a,b)=>a[0]-b[0])
let covered=0
for(const [start,end]of intervals){
 assert(start-covered<1e-10,'unsupported edge '+[covered,start])
 covered=Math.max(covered,end)
}
assert.equal(covered,1)
assert(supported.length===279&&supported.every(([,q])=>q>0&&q<.202))
console.log('Full cap-to-walk intersection',{length:Math.hypot(B[0]-A[0],B[2]-A[2]),intervals:intervals.length})
if(process.argv.includes('--check'))process.exit(0)
const axis=read('scripts/field/bend/road.csv','utf8').split('\n').find(x=>x.startsWith('bend-eye-2454,')).split(',').slice(1).map(Number).map(Math.fround)
const add=(a,b,t=1)=>a.map((v,k)=>v+t*b[k]),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x]
const unit=a=>a.map(q=>q/Math.hypot(...a))
const colors={'-1':[174,162,130],'-2':[83,83,87],'-8':[57,75,94],'-10':[80,79,76],'-15':[144,138,123],'-17':[124,121,114],'-30':[204,197,180]}
const gamma=x=>255*(x<=.0031308?12.92*x:1.055*Math.pow(x,1/2.4)-.055)
const origin=([x,z,X,Z,lens,angle,high])=>[[x,height(x,z)+lens,z],[X,height(X,Z)+high,Z],angle]
function draw(name,[eye,look,angle]){
 const W=1920,H=1080,f=H*.5/Math.tan(angle*Math.PI/360)
 const forward=unit(add(look,eye,-1)),right=unit(cross(forward,[0,1,0])),up=cross(right,forward)
 const sun=unit([-.72,.82,.25]),depth=new Float32Array(W*H).fill(Infinity),who=new Int32Array(W*H).fill(-1)
 const toP=q=>{const t=add(q,eye,-1);return[dot(t,right),dot(t,up),dot(t,forward)]}
 const project=p=>[W/2+f*p[0]/p[2],H/2-f*p[1]/p[2],1/p[2]]
 const shade=[]
 for(let i=0;i<pos();i++){
  const tri=face(i),q=tri.map(toP),clipped=[]
  if(q.every(v=>v[2]<.03))continue
  for(let j=0;j<3;j++){
    const a=q[j],b=q[(j+1)%3]
    if(a[2]>=.03)clipped.push(a)
    if((a[2]<.03)!=(b[2]<.03))clipped.push(add(a,add(b,a,-1),(.03-a[2])/(b[2]-a[2])))
  }
  const [a,b,c]=tri,norm=unit(cross(add(b,a,-1),add(c,a,-1)))
  const N=dot(norm,add(eye,a,-1))>0?norm:norm.map(q=>-q)
  const scale=.68+.38*Math.max(0,dot(sun,N))+.055*N[1]
  const k=9*i,tag=col[k],glass=tag===1&&col[k+1]===1&&col[k+2]===0
  const paint=glass?[55,72,92]:colors[tag]??[0,1,2].map(j=>gamma(col[k+j]))
  shade[i]=paint.map(x=>x*scale)
  const points=clipped.map(project)
  for(let t=2;t<points.length;t++){
    const a=points[0],b=points[t-1],c=points[t],u=add(b,a,-1),v=add(c,a,-1)
    const det=u[0]*v[1]-v[0]*u[1]
    if(Math.abs(det)<1e-8)continue
    const x0=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),x1=Math.min(W-1,Math.ceil(Math.max(a[0],b[0],c[0])))
    const y0=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),y1=Math.min(H-1,Math.ceil(Math.max(a[1],b[1],c[1])))
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
     const X=x+.5-a[0],Y=y+.5-a[1],l=(X*v[1]-Y*v[0])/det,m=(Y*u[0]-X*u[1])/det
     if(l<0||m<0||l+m>1)continue
     const d=1/(a[2]+l*u[2]+m*v[2]),idx=x+y*W
     if(d<depth[idx]){depth[idx]=d;who[idx]=i}
    }
  }
 }
 const cv=createCanvas(W,H),ctx=cv.getContext('2d'),img=ctx.createImageData(W,H),buf=img.data
 for(let i=0;i<who.length;i++){
  const rgb=shade[who[i]]??[216,224,235],d=depth[i]
  let shadeEdge=1
  if(Number.isFinite(d))for(const k of [i-5,i+5,i-W*5,i+W*5]){
    const diff=d-depth[k]
    if(diff>.035&&diff<.19)shadeEdge-=.065
  }
  for(let t=0;t<3;t++)buf[i*4+t]=rgb[t]*shadeEdge
  buf[4*i+3]=255
 }
 ctx.putImageData(img,0,0);write(join(out,name+'.png'),cv.toBuffer('image/png'),{flag:'wx'})
 console.log(name,project(toP([...world(door.u,door.v+.72).slice(0,1),record.base+.88,world(door.u,door.v+.72)[1]])))
}
draw('eye-2454',origin(axis))
const at=(du,dv,y)=>{const [x,z]=world(door.u+du,door.v+dv);return[x,record.base+y,z]}
draw('threshold',[at(-1.44,3.26,2.07),at(0,.57,.96),48])
draw('approach',[at(-4.95,6.65,7.58),at(-4,.41,.75),62])
