// Read-only cross-check of native QA probes on the three near pages.
// --staging loads generated 3531 and 1733 surfaces before they are packaged.
import {openSync,readSync,closeSync,readFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {height} from '../../scripts/graded-height.mjs'
import {sharedPath} from '../../scripts/court/shared-path.mjs'
import {Model} from '../../src/models.js'
import {gardenSolids} from './garden.mjs'
import features from '../../src/court/features.json' with {type:'json'}
import {site,siteSolids} from '../../scripts/court/site.mjs'
import {property3531} from '../../scripts/court/roof.mjs'
import assert from 'node:assert/strict'
const staging=process.argv.includes('--staging'),base='Unity/Assets/StreamingAssets/Amherst/'
const json=f=>JSON.parse(readFileSync(f))
const [record]=json('src/court/sections.json'),contacts=json('src/court/site-contact.json')
const samples=[],walls=[],asphalt=new Map()
const sub=(p,q)=>[p[0]-q[0],p[1]-q[1]],dot=(p,q)=>p[0]*q[0]+p[1]*q[1]
const add=(p,q,t=1)=>[p[0]+q[0]*t,p[1]+q[1]*t],f=Math.fround
const norm=p=>Math.hypot(...p)
const dir=[Math.cos(record.yaw),Math.sin(record.yaw)],side=[-dir[1],dir[0]]
const testFace=(material,points)=>{
 if(![-6,-17,-18,-19,-28,-30,-32].includes(material))return
 const [a,b,c]=points.map(([x,y,z])=>[f(x),f(z),f(y)])
 if(Math.abs(a[0]-124)>24||Math.abs(a[1]+474)>33)return
 const u=sub(b,a),v=sub(c,a),d=u[0]*v[1]-u[1]*v[0]
 if(Math.abs(d)>1e-7)samples.push({material,a,b,c,u,v,d})
}
function level(p){
 const h=height(...p)
 let y=h,kind=0
 for(const {material,a,b,c,u,v,d} of samples){
   const [dx,dz]=sub(p,a)
   if(Math.abs(dx)>7||Math.abs(dz)>7)continue
   const t=(dx*v[1]-dz*v[0])/d,s=(u[0]*dz-u[1]*dx)/d
   if(t>=-.0001&&s>=-.0001&&t+s<=1.0001){
     const k=a[2]+t*(b[2]-a[2])+s*(c[2]-a[2])
     if(k>y){y=k;kind=material}
   }
 }
 return {h,y,lift:y-h,kind}
}
function blocked(p,r=.24){
 for(const [x,z,w,d,a,poly] of walls){
   const q=sub(p,[x,z])
   if(Math.abs(dot(q,[Math.cos(a),Math.sin(a)]))>w*.5+r||Math.abs(dot(q,[-Math.sin(a),Math.cos(a)]))>d*.5+r)continue
   if(!poly.length)return [x,z]
   let hit=false
   for(let i=0,k=poly.length-2;i<poly.length;k=i,i+=2){
     const A=poly.slice(i,i+2),B=poly.slice(k,k+2),e=sub(B,A)
     if(x===124.9&&z===-474.8&&poly.length===52){
       const t=Math.max(0,Math.min(1,dot(sub(p,A),e)/(dot(e,e)||1)))
       if(norm(sub(p,add(A,e,t)))<r)return [x,z]
     }
     if((A[1]>p[1])!==(B[1]>p[1])&&p[0]<A[0]+e[0]*(p[1]-A[1])/e[1])hit=!hit
   }
   if(hit)return [x,z]
 }
}
const fd=openSync(base+'world.bin','r')
for(const key of ['0,-4','1,-4','0,-3']){
 const [offset,n]=json(base+'index.bin')[key],piece=Buffer.alloc(n)
 readSync(fd,piece,0,n,offset)
 const buf=inflateSync(piece),first=buf.readUInt32LE()+4,meta=JSON.parse(buf.subarray(4,first))
 walls.push(...meta[1].filter(([x,z])=>!staging||x!==124.9||z!==-474.8))
 for(const [id,x,y,z,a,s,h,l]of meta[0])if(id>=44&&id<=49)walls.push([x,z,2*s,(id===47?5.06:4.86)*l,a,[]])
 asphalt.set(key,buf.subarray(first,first+288*288*4))
 const data=buf.subarray(first+288*288*4)
 for(let i=0;i<data.length/2;i+=36)testFace(data.readFloatLE(i+data.length/2),[0,12,24].map(j=>[0,4,8].map(k=>data.readFloatLE(i+j+k))))
}
closeSync(fd)
if(staging){
 walls.push(property3531(record).collider,...siteSolids(record,contacts),...gardenSolids(features))
 const m=new Model();site(m,record,contacts,true);sharedPath(m)
 for(let i=0;i<m.pos.length;i+=9)testFace(m.col[i],[0,3,6].map(j=>m.pos.slice(i+j,i+j+3)))
}
const wall=walls.find(w=>w[0]===124.9&&w[1]===-474.8)
assert.equal(wall[5].length,52)
const body=record.worldRing
for(let i=0;i<body.length;i++){
 const a=body[i].map(f),b=body[(i+1)%body.length].map(f)
 assert(norm(sub(a,wall[5].slice(2*i,2*i+2)))<.002)
 const mid=add(a,sub(b,a),.5),d=sub(b,a),normal=[d[1]/norm(d),-d[0]/norm(d)]
 const w=blocked(add(mid,normal,-.01),0)
 assert(w&&w[0]===124.9&&w[1]===-474.8,'Missing wall '+i)
 assert(!blocked(add(mid,normal,.01),0),'Extra wall '+i)
}
const args=readFileSync('Unity/Assets/Amherst/CourtCheck.cs','utf8')
const traces=[...args.matchAll(/(Trace|Deck)\((\d+),([^;]+?),([0-9]+)\);/g)]
assert.equal(traces.length,7)
let failures=0,probes=0,missing=0
for(const [_,label,id,points,n] of traces){
 let [a,b,c]=[...points.matchAll(/P\(([^,]*)f,([^,]+?)f\)/g)].map(v=>[f(+v[1]),f(+v[2])])
 const rear=label==='Deck'
 if(rear){c=b;b=a;a=add(b,dir,-.275*(+n-1)-.11)}
 const path=sub(b,c),Gap=d=>add(c,path,d/dot(path,dir)*(rear?-1:1))
 let steps=0,prev,max=0,min=1,local=0,drops=0
 for(const [from,to] of [[a,b],[b,Gap(.245)]]){
   const count=Math.ceil(norm(sub(to,from))/.035)
   for(let i=local===0?0:1;i<=count;i++){
     const p=add(from,sub(to,from),i/count).map(f)
     const {h,y,lift,kind}=level(p)
     const soil=asphalt.get('0,-4'),k=4*(Math.floor(p[0]*2)+288*Math.floor((p[1]+576)*2))
     const blockedBy=blocked(p)
     if(blockedBy||soil[k+2]>soil[k]*1.7){failures++;if(failures<7)console.error('blocked',id,p,blockedBy)}
     if(!rear&&(lift<=.009||!local&&Math.abs(lift-.014)>.002)){missing++;drops++}
     if(prev!=null){
       if(y-prev>.055)steps++
       max=Math.max(max,Math.abs(y-prev))
     }
     min=Math.min(min,lift)
     prev=y;local++;probes++
   }
 }
 const radius=!!blocked(Gap(.235))&&!blocked(Gap(.235),0)&&!!blocked(Gap(-.02),0)&&!blocked(Gap(.245))
 if(!radius||steps!==+n||max>.185||Math.abs(prev-11.3031)>.002)failures++
 if(rear)for(const s of [-1,1])for(const [x,z] of [[.039,s*.92],[-.27,s*.58]]){
   if(!blocked(add(add(b,dir,x),side,z),.025)){failures++;console.error('guard miss',id,x,z)}
 }
 console.log({id,local,steps,max:+max.toFixed(5),min:+min.toFixed(5),top:+prev.toFixed(5),radius,drops})
}
console.log({staging,probes,failures,missing})
assert(probes>475&&failures===0&&missing===0)
if(process.argv.includes('--seam')){
 const paths={
   west:[[125.02,-495.5],[126.88,-492.32],[130.7,-488],[132.3,-485.7],[132.81170,-483.09125]],
   east:[[131.99,-495.52],[131.355,-491.645],[131.07,-489.1],[132.28,-485.69],[132.81170,-483.09125]],
   connections:[[132.81170,-483.09125],[132.04,-478.8],[131.03398,-473.39987],[130.25,-467],[129.50513,-462.04914]]
 }
 for(const [name,points] of Object.entries(paths)){
   let prev,maxSlope=0,min=1,max=0,gaps=0,blockedAt=[],jumps=[],num=0
   for(let i=1;i<points.length;i++){
     const q=points[i-1],d=sub(points[i],q),n=Math.ceil(norm(d)/.025)
     for(let j=i===1?0:1;j<=n;j++){
       const p=add(q,d,j/n).map(f),lift=level(p)
       if(prev&&Math.abs(lift.y-prev.y)>.01)jumps.push({p,from:prev.lift,to:lift.lift})
       if(prev)maxSlope=Math.max(maxSlope,Math.abs(lift.y-prev.y))
       if(lift.lift<.001)gaps++
       min=Math.min(min,lift.lift);max=Math.max(max,lift.lift)
       if(blocked(p))blockedAt.push(p)
       num++;prev=lift
     }
   }
   console.log({name,num,min,max,maxSlope,gaps,blocked:blockedAt.length,first:blockedAt[0],jumps:jumps.slice(0,5)})
 }
}
