// Validate the warning surfaces against the actual concrete triangles.
// Pass --packed after the world rebuild to require both exact byte ranges.
import assert from 'node:assert/strict'
import {readFileSync as read,openSync,readSync,closeSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {warningSurface} from './warning.mjs'
const load=p=>import(pathToFileURL(resolve(p)))
const {Model}=await load('src/models.js'),{plane}=await load('scripts/site-tools.mjs')
const {rampSpec,rampPoint,landings}=await load(process.argv.includes('--staged')?'.cache/ramp-path/trial.mjs':'scripts/field/crossing/landing.mjs')
const faces=[]
function packed(){
 const root=resolve(process.argv.find(a=>a.startsWith('--assets='))?.slice(9)||'Unity/Assets','StreamingAssets/Amherst')+'/'
 const [at,n]=JSON.parse(read(root+'index.bin'))['0,2']
 const data=Buffer.alloc(n),fd=openSync(root+'world.bin','r')
 try{assert.equal(readSync(fd,data,0,n,at),n)}finally{closeSync(fd)}
 const chunk=inflateSync(data),raw=chunk.subarray(4+chunk.readUInt32LE()+288*288*4)
 assert.equal(raw.length%72,0)
 return [raw.subarray(0,raw.length/2),raw.subarray(raw.length/2)]
}
const bytes=a=>Buffer.from(Float32Array.from(a).buffer)
const check=process.argv.includes('--packed')
const ramps=landings(new Model())
const [xyz,rgb]=check?packed():[bytes(ramps.pos),bytes(ramps.col)]
const verts=(p,i)=>Array.from({length:9},(_,j)=>p.readFloatLE(i+4*j))
for(let i=0;i<xyz.length;i+=36){
 if(rgb.readFloatLE(i)!==-6)continue
 const [x,y,z,a,b,c,d,e,f]=verts(xyz,i)
 if(x<30||x>51||z<302||z>313)continue
 faces.push([x,y,z,a-x,b-y,c-z,d-x,e-y,f-z,(a-x)*(f-z)-(d-x)*(c-z)])
}
function foot(X,Z){
 let now=-Infinity
 for(const [x,y,z,a,b,c,d,e,f,g] of faces){
   const u=((X-x)*f-(Z-z)*d)/g,v=(a*(Z-z)-c*(X-x))/g
   if(u>=-.0001&&v>=-.0001&&u+v<=1.0001)now=Math.max(now,y+u*b+v*e)
 }
 assert(Number.isFinite(now),'Unbacked panel at '+X+','+Z)
 return now
}
const report=[]
for(const side of [-1,1]){
 const m=warningSurface(new Model(),side,{rampSpec,rampPoint,plane})
 const vertices=bytes(m.pos),colors=bytes(m.col)
 const at=xyz.indexOf(vertices)
 assert(at>=0&&!(at%36)&&xyz.lastIndexOf(vertices)===at,'Expected exactly one warning surface')
 assert(rgb.subarray(at,at+colors.length).equals(colors))
 assert(m.col.length===m.pos.length&&m.col.every(q=>q>0&&q<1))
 const p=Float32Array.from(m.pos),[X,,Z]=rampPoint(side,0,0)
 const [a,,c]=rampPoint(side,1,0),[b,,d]=rampPoint(side,0,1)
 const point=(x,y,z)=>[(a-X)*(x-X)+(c-Z)*(z-Z),(b-X)*(x-X)+(d-Z)*(z-Z),y-foot(x,z)]
 const points=[]
 for(let i=0;i<p.length;i+=9){
   const [x,y,z,l,h,k,t,r,w]=p.subarray(i,i+9)
   assert((l-x)*(w-z)-(k-z)*(t-x)<-1e-11,'Inverted or degenerate face')
   assert(Math.hypot((l-x)*(w-z)-(k-z)*(t-x),(h-y)*(w-z)-(k-z)*(r-y),(l-x)*(r-y)-(h-y)*(t-x))>1e-5,'Degenerate Unity normal')
   for(let j=i;j<i+9;j+=3)points.push(point(...p.subarray(j,j+3)))
   const e=(y+h+r)/3-foot((x+l+t)/3,(z+k+w)/3)
   assert(e>.00021&&e<.00822,'Drape triangle at '+e)
 }
 const minima=[0,1,2].map(i=>Math.min(...points.map(q=>q[i])))
 const maxima=[0,1,2].map(i=>Math.max(...points.map(q=>q[i])))
 const close=(a,b,e=.00003)=>assert(Math.abs(a-b)<e,[a,b].join(' vs '))
 close(minima[0],.055);close(maxima[0],.6646)
 close(minima[1],-(rampSpec(side).width-.1)/2);close(maxima[1],-minima[1])
 close(minima[2],.0003);close(maxima[2],.00808)
 const cols=side<0?34:35,n=cols*10
 const start=points.length-48*n
 assert(start>0&&start<200)
 for(let j=0;j<n;j++){
    const s=.3598+(Math.floor(j/cols)-4.5)*.05842,v=(j%cols-(cols-1)*.5)*.05842
    const dome=points.slice(start+48*j,start+48*j+48)
    let foot=0
    for(const [x,z,y]of dome){
      const low=y<.005
      close(y,low?.003:.00808)
      close(Math.hypot(x-s,z-v),.015875*(low?1:.55))
      if(low)foot++
    }
    assert.equal(foot,18)
 }
 report.push({side,domes:n,triangles:p.length/9,minima,maxima})
}
console.log({packed:check,report:report.map(r=>[r.side,r.domes,r.triangles,...r.minima,...r.maxima])})
