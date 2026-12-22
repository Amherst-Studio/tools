// Independently evaluate the baked route file and the streamed tile payload.
// The same historic source was used to fit the other stations, so this is
// agreement with a particular basemap, not an accuracy claim about today.
import {readFileSync as read,writeFileSync,mkdirSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import assert from 'node:assert/strict'
import rails from '../src/cherry-rails.json' with {type:'json'}
import raw from '../src/map.json' with {type:'json'}
import fit from '../src/cherry-registration.json' with {type:'json'}
import plan from '../src/lane-fronts.json' with {type:'json'}
import {height} from './graded-height.mjs'
import {homeAt,curbGap} from './house-sites.mjs'
import {loopSites} from './loop-sites.mjs'
import {mailSite,sidewalk} from './path-clearance.mjs'
const path='Unity/Assets/StreamingAssets/Amherst/',out='output/alignment-study/'
const {roads,nodes}=JSON.parse(read(path+'routes.bin')),osm=raw.roads.filter(a=>a[1]>=0)
const round=x=>+x.toFixed(3)
function stats(arr){
 const n=arr.map(Math.abs).sort((a,b)=>a-b)
 const q=t=>{const v=t*(n.length-1),i=Math.floor(v);return round(n[i]+(v-i)*((n[i+1]??n[i])-n[i]))}
 return {median:q(.5),p95:q(.95),max:q(1)}
}
const before=[],after=[],streets=[]
for(const [id,l,h,items] of fit.sections){
 const [name,,src]=osm[id],p=roads[id][2]
 assert.equal(name,roads[id][0]);assert.equal(src.length,p.length)
 const a=[],b=[]
 for(const [x,z,nx,nz,d,width,pred]of items){
    let err=Infinity,e,expected
    for(let j=l*2;j<h*2;j+=2){
       const u=src[j+2]-src[j],v=src[j+3]-src[j+1]
       const t=Math.max(0,Math.min(1,((x-src[j])*u+(z-src[j+1])*v)/(u*u+v*v)))
       const r=Math.hypot(x-src[j]-t*u,z-src[j+1]-t*v)
       if(r>=err)continue
       err=r
       const shift=k=>(p[k]-src[k])*(1-t)+(p[k+2]-src[k+2])*t
       expected=e=d-nx*shift(j)-nz*shift(j+1)
       if(id===684&&j===0&&r<.001){
          // Sheerman's first node slid along the fitted leg to meet East
          // Pleasant. Keep the original fit test on its own stationing.
          // Measure the shipped line at the same geographic cross-section.
          expected=d-t*(nx*(p[2]-src[2])+nz*(p[3]-src[3]))
          const dx=p[2]-p[0],dz=p[3]-p[1]
          const change=Math.abs((src[0]-p[0])*dz-(src[1]-p[1])*dx)/Math.hypot(dx,dz)
          assert(change<.001,'Sheerman shifted across the road')
          const along=((x-p[0])*nz-(z-p[1])*nx)/(dx*nz-dz*nx)
          assert(along>=0&&along<=1)
          e=d-nx*(p[0]+along*dx-x)-nz*(p[1]+along*dz-z)
          assert(Math.abs(e-expected)<.002,'Sheerman cross-section')
       }
    }
    assert(err<.001&&Math.abs(pred-expected)<.002&&width>=6&&width<=10,name+' station '+[x,z,e,pred])
    a.push(d);b.push(e)
 }
 const initial=stats(a),now=stats(b)
 assert(now.p95<initial.p95&&now.p95<.34&&now.max<.61&&now.median<.125)
 streets.push({name,id,count:items.length,before:initial,after:now})
 before.push(...a);after.push(...b)
}
assert.equal(after.length,377)
const moves=stats(fit.steps.map(([x,z,a,b])=>Math.hypot(x-a,z-b)))
assert(moves.max<=2.025)
for(const [i,j,,,x,z]of fit.nodes){
 for(const r of [i,j])assert(roads[r][2].some((u,k,p)=>k%2===0&&u===x&&p[k+1]===z))
 assert.equal(nodes.filter(n=>n[0]===x&&n[1]===z).length,1)
}
const world=read(path+'world.bin'),index=JSON.parse(read(path+'index.bin'))
let area=0,count=0,high=0,hardware=0
const fences=new Map()
for(const [id,kind,line]of rails.lines)for(let i=1;i<line.length;i++){
 const [a,b]=line[i-1],[x,z]=line[i]
 fences.set([.5*(a+x),.5*(b+z)].join(),[id,kind,Math.hypot(a-x,b-z)])
}
let railLength=0,wallLength=0,verge=Infinity,railChecks=0
const sourceArea=p=>Math.abs(p.slice(1).reduce((s,[x,z],i)=>s+p[i][0]*z-p[i][1]*x,0)/2)
const target=plan.walks.reduce((s,[,o,h])=>s+sourceArea(o)-h.reduce((s,q)=>s+sourceArea(q),0),0)
const probes=Array.from(read('Unity/Assets/Amherst/RegistrationCheck.cs','utf8').split('var checks=new Vector2[]{')[1].split('};')[0].matchAll(/new Vector2\(([-.\d]+)f,([-.\d]+)f\),/g),m=>[+m[1],+m[2]])
assert.equal(probes.length,plan.walks.length)
// Follow the measured joins in the delivered mesh. Either pavement type
// is acceptable at a driveway. Allow 2 mm for rounded polygon coordinates.
const pending=new Map()
for(const [i,j,[[x,z],[a,b]]]of plan.joins){
 const steps=Math.ceil(Math.hypot(a-x,b-z)*10)
 for(let k=0;k<=steps;k++)pending.set([x+(a-x)*k/steps,z+(b-z)*k/steps],[i,j,k])
}
const joinSamples=pending.size
function cover(buf,at){
 if(!pending.size)return
 let x=buf.readFloatLE(at),z=buf.readFloatLE(at+8),a=buf.readFloatLE(at+12),b=buf.readFloatLE(at+20),u=buf.readFloatLE(at+24),v=buf.readFloatLE(at+32)
 let l=Math.min(x,a,u)-.002,r=Math.max(x,a,u)+.002,t=Math.min(z,b,v)-.002,h=Math.max(z,b,v)+.002
 for(const q of pending.keys()){
   const [X,Z]=q
   if(X<l||X>r||Z<t||Z>h)continue
   const side=(m,n,i,j)=>((X-m)*(j-n)-(Z-n)*(i-m))/(Math.hypot(i-m,j-n)||1)
   const d=side(x,z,a,b),e=side(a,b,u,v),f=side(u,v,x,z)
   if(Math.min(d,e,f)>=-.002||Math.max(d,e,f)<=.002)pending.delete(q)
 }
}
const loop=read('Unity/Assets/Resources/Cherry.bytes'),half=(loop.length-76)/2
for(let j=76;j<76+half;j+=36)if(loop.readFloatLE(j+half)===-2)cover(loop,j)
const seen=new Set()
for(let i=-1;i<=5;i++)for(let j=-12;j<=-7;j++){
 const [s,l]=index[[i,j]],buf=inflateSync(world.subarray(s,s+l))
 const end=buf.readUInt32LE()+4,t=end+288*288*4,bytes=(buf.length-t)/2
 const [,boxes,labels]=JSON.parse(buf.subarray(4,end))
 for(const [x,z,w,d,a]of boxes){
    const key=[x,z].join()
    if(!fences.has(key))continue
    const [id,kind,span]=fences.get(key)
    fences.delete(key)
    assert(Math.abs(w-span)<.04)
    if(kind==='RETWALL')wallLength+=span
    else railLength+=span
    for(let i=0;i<=Math.ceil(w*10);i++){
       const t=w*(i/Math.ceil(10*w)-.5),u=x+t*Math.cos(a),v=z+t*Math.sin(a)
       assert(!sidewalk(u,v,d/2+.16),'obstructed sidewalk by rail '+id)
       verge=Math.min(verge,curbGap(u,v)-d/2)
       railChecks++
    }
 }
 for(const [name,x,,z]of labels)assert(!sidewalk(x,z,.42),'placard blocks footway '+name)
 for(const [id,type,x,z]of plan.hardware)if(i===Math.floor(x/144)&&j===Math.floor(z/144)){
    const item=boxes.filter(([a,b])=>x===a&&z===b)
    assert.equal(item.length,1,'fixture '+id)
    const [,,w,d]=item[0]
    assert(!sidewalk(x,z,Math.hypot(w,d)/2+.24),'fixture overlaps walk '+id)
    hardware++
 }
 for(let k=t;k<t+bytes;k+=36){
    const slot=buf.readFloatLE(k+bytes)
    if(slot===-2||slot===-28)cover(buf,k)
    if(slot!==-28)continue
    let triangle=[]
    for(let v=k;v<k+36;v+=12){
       const x=buf.readFloatLE(v),y=buf.readFloatLE(v+4),z=buf.readFloatLE(v+8)
       high=Math.max(high,Math.abs(y-height(x,z)-.031))
       triangle.push([x,z])
    }
    const [[x,z],[u,v],[a,b]]=triangle
    const cross=(X,Z)=>triangle.map(([x,z],i)=>{let [r,s]=triangle[(i+1)%3];return (X-x)*(s-z)-(Z-z)*(r-x)})
    const size=((a-x)*(v-z)-(u-x)*(b-z))/2
    assert(size>-.0001)
    for(const q of probes)if(cross(...q).every(v=>v>=-1e-7))seen.add(q)
    assert(sidewalk((x+u+a)/3,(z+v+b)/3,.001))
    area+=size;count++
 }
}
assert.equal(seen.size,probes.length)
assert.equal(pending.size,0,'Gaps between footways and drives '+JSON.stringify([...pending].slice(0,4)))
assert.equal(hardware,30)
assert.equal(hardware,plan.hardware.length)
assert.equal(fences.size,0)
assert(verge>.35&&railLength>127&&wallLength>32)
assert(high<.00025&&Math.abs(area-target)<.2)
let moved=0,posted=0
for(const h of [...homeAt.values(),...loopSites.values()]){
 if(!h.drive||h.id===84)continue
 const p=mailSite(h,curbGap),site=h.world(...p)
 assert(!sidewalk(...site,.43))
 if(Math.hypot(p[0]-h.drive.mail[0],p[1]-h.drive.mail[1])>.01)moved++
 posted++
}
assert(!sidewalk(670.9,-1035.4,.43))
const rules=JSON.parse(read('Unity/Assets/Resources/RoadRules.json'))
for(const [x,z]of [...rules.signs,...rules.marker,...rules.oneWay])assert(!sidewalk(x,z,.42),'road sign overlaps path '+x+','+z)
const report={source:fit.source,units:'metres',stations:after.length,before:stats(before),after:stats(after),streets,moves,vertices:fit.steps.length,
 barriers:{railLength:round(railLength),wallLength:round(wallLength),roadGap:round(verge),probes:railChecks},
 paths:{records:new Set(plan.records).size,joins:plan.joins.length,joinSamples,parts:probes.length,triangles:count,area:round(area),expected:round(target),maxLiftError:+high.toFixed(6)},hardware,posted,moved}
mkdirSync(out,{recursive:true})
writeFileSync(out+'registration.json',JSON.stringify(report,null,2)+'\n')
console.log('Historic pavement comparison',JSON.stringify(report))
