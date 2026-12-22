// Run from the root. Include --packed to require the compressed tile 0,1.
import assert from 'node:assert/strict'
import {readFileSync as read,openSync,readSync,closeSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {appendStrongWarnings} from './warning.mjs'
import {strongLandings,lips} from './landing.mjs'
const {Model}=await import(pathToFileURL(resolve('src/models.js')))
function packed(){
 const root=resolve(process.argv.find(a=>a.startsWith('--assets='))?.slice(9)||'Unity/Assets','StreamingAssets/Amherst')+'/'
 const [at,n]=JSON.parse(read(root+'index.bin'))['0,1']
 const data=Buffer.alloc(n),fd=openSync(root+'world.bin','r')
 try{assert.equal(readSync(fd,data,0,n,at),n)}finally{closeSync(fd)}
 const chunk=inflateSync(data),raw=chunk.subarray(4+chunk.readUInt32LE()+288*288*4)
 assert.equal(raw.length%72,0)
 return [raw.subarray(0,raw.length/2),raw.subarray(raw.length/2)]
}
const bytes=a=>Buffer.from(Float32Array.from(a).buffer)
const check=process.argv.includes('--packed')
const m=strongLandings(new Model()),start=m.pos.length
const base=[bytes(m.pos),bytes(m.col)]
appendStrongWarnings(m)
const twin=[bytes(m.pos),bytes(m.col)]
const [xyz,rgb]=check?packed():twin
const vis=bytes(m.pos.slice(start))
const at=xyz.indexOf(vis)
assert(at>=0&&at%36===0&&xyz.lastIndexOf(vis)===at,'Expected exactly one pair of Strong warning surfaces')
for(const [i,buf]of [xyz,rgb].entries()){
 assert(twin[i].subarray(0,start*4).equals(base[i]),'Landing changed')
 assert(buf.subarray(at-start*4,at+vis.length).equals(twin[i]),'Strong ramp and warning payload mismatch')
}
assert(m.col.length===m.pos.length&&m.col.slice(start).every(q=>q>0&&q<1))
const faces=[]
for(let i=at-start*4;i<at;i+=36){
 if(rgb.readFloatLE(i)!==-6)continue
 const [x,y,z,a,b,c,d,e,f]=Array.from({length:9},(_,j)=>xyz.readFloatLE(i+4*j))
 faces.push([x,y,z,a-x,b-y,c-z,d-x,e-y,f-z,(a-x)*(f-z)-(d-x)*(c-z)])
}
function foot(X,Z){
 for(const [x,y,z,a,b,c,d,e,f,g]of faces){
   const u=((X-x)*f-(Z-z)*d)/g,v=(a*(Z-z)-c*(X-x))/g
   if(u>=-.000025&&v>=-.000025&&u+v<=1.000025)return y+u*b+v*e
 }
 assert.fail('Unbacked panel at '+X+','+Z)
}
const close=(a,b,e=.00003)=>assert(Math.abs(a-b)<e,[a,b].join(' vs '))
const p=Float32Array.from(m.pos.slice(start))
let total=0
for(const [id,[a,b]] of lips.entries()){
 const side=id?1:-1,cols=id?26:31,domes=cols*10,span=id?1.524:1.8288
 const lip=id?.055:.086,offset=id?0:-.19
 const len=Math.hypot(b[0]-a[0],b[1]-a[1])
 const u=(b[0]-a[0])/len,v=(b[1]-a[1])/len
 const points=[],areas=[]
 for(let i=0;i<p.length;i+=9){
   const [x,y,z,l,h,k,t,r,w]=p.subarray(i,i+9)
   if((x<48)!==(side<0))continue
   total++
   const d=(l-x)*(w-z)-(k-z)*(t-x)
   assert(d< -1e-11,'Inverted face')
   assert(Math.hypot(d,(h-y)*(w-z)-(k-z)*(r-y),(l-x)*(r-y)-(h-y)*(t-x))>1e-5,'Degenerate normal')
   areas.push(-d/2)
   for(let j=i;j<i+9;j+=3){
      const X=p[j]-(a[0]+b[0])/2,Z=p[j+2]-(a[1]+b[1])/2
      points.push([side*(v*X-u*Z),u*X+v*Z-offset,p[j+1]-foot(p[j],p[j+2])])
   }
   const e=(y+h+r)/3-foot((x+l+t)/3,(z+k+w)/3)
   assert(e>.00021&&e<.00822,'Unseated warning triangle '+e)
 }
 const minima=[0,1,2].map(i=>Math.min(...points.map(q=>q[i])))
 const maxima=[0,1,2].map(i=>Math.max(...points.map(q=>q[i])))
 close(minima[0],lip);close(maxima[0],lip+.6096)
 close(minima[1],-span/2);close(maxima[1],span/2)
 close(minima[2],.0003);close(maxima[2],.00808)
 const base=areas.length-domes*16
 assert(base>0&&base<120)
 close(areas.slice(0,base).reduce((n,x)=>n+x,0),span*.6096)
 for(let j=0;j<domes;j++){
    const s=lip+.3048+(Math.floor(j/cols)-4.5)*.05842,v=(j%cols-(cols-1)*.5)*.05842
    const dom=points.slice(3*base+48*j,3*base+48*j+48)
    let lowCount=0
    for(const [x,z,y]of dom){
      const low=y<.005
      close(y,low?.003:.00808)
      close(Math.hypot(x-s,z-v),.015875*(low?1:.55))
      if(low)lowCount++
    }
    assert.equal(lowCount,18)
 }
 console.log({side,domes,base,triangles:areas.length,span,depth:.6096,lip})
}
assert.equal(total,9263)
console.log({packed:check,triangles:total,bytes:total*72})
