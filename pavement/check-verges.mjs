// Geometry-only check. Run from the project root with Node. Read the actual
// generator output in Float32 precision, without repacking or starting Unity.
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {Color} from 'three'
const load=name=>import(pathToFileURL(resolve('scripts',name+'.mjs')))
const {default:mesh}=await load('hillside-verges')
const {height}=await load('graded-height')
const {landings,landingGap}=await load('walk-landings')
const {default:map}=await load('map-native')
const {edgeWidth}=await load('widths')
// These are the active generator's solid-color vertex channels. The retaining
// wall tile also contains street lamps, house lots and pavement overlays.
const tags=new Map()
for(const [type,colors] of Object.entries({
  shoulder:'393936 40413e 4b4943 4b4842 5f5c57 565450 605c55 655f55 776e5d 71664c 776447 8d7f62 76664a',
  grass:'655f34 88834e 807848 6c692c',
  litter:'8e6234 a96e32 d3943b bd8137 916239 834532 815331 9f7138 a69646',
  grate:'39352f'
}))for(const hex of colors.split(' '))tags.set(new Color('#'+hex).toArray().join(),type)

const sub=([x,z],[a,b])=>[x-a,z-b],add=([x,z],[a,b],k=1)=>[x+k*a,z+k*b]
const dot=([x,z],[a,b])=>x*a+z*b,cross=([x,z],[a,b])=>x*b-z*a
const dist=(p,q)=>Math.hypot(...sub(p,q))
function overlaps(a,b){
 // Separating axes of both convex polygons, including the apron end edges.
 for(const ring of [a,b])for(let i=0;i<ring.length;i++){
   const u=ring[i],v=sub(ring[(i+1)%ring.length],u)
   const proj=p=>cross(v,p),A=a.map(proj),B=b.map(proj)
   if(Math.min(...A)>=Math.max(...B)||Math.min(...B)>=Math.max(...A))return false
 }
 return true
}
const openings=landings.filter(l=>l.path)
assert.equal(openings.length,7)
const field=new Map(),rims=[]
const key=(x,z)=>Math.floor(z)*65536+Math.floor(x)
const tolerance=.00025
function insert(poly){
 const X=poly.map(p=>p[0]),Z=poly.map(p=>p[1])
 for(let x=Math.floor(Math.min(...X)-tolerance);x<=Math.max(...X)+tolerance;x++)
 for(let z=Math.floor(Math.min(...Z)-tolerance);z<=Math.max(...Z)+tolerance;z++){
   const k=key(x,z)
   if(!field.has(k))field.set(k,[])
   field.get(k).push(poly)
 }
}
function distance(p){
 let best=Infinity
 for(const face of field.get(key(...p))||[]){
    let inside=true
    for(let i=0;i<3;i++){
       const a=face[i],d=sub(face[(i+1)%3],a),e=sub(p,a)
       if(cross(d,e)>0)inside=false
       const t=Math.max(0,Math.min(1,dot(d,e)/dot(d,d)))
       best=Math.min(best,(e[0]-t*d[0])**2+(e[1]-t*d[1])**2)
    }
    if(inside)return 0
 }
 return Math.sqrt(best)
}
const counts={shoulder:0,grass:0,litter:0,grate:0}
let top=0,low=Infinity,high=-Infinity,drift=0,probes=0
for(const {mesh:{pos,col}}of mesh.values()){
 assert(pos.length===col.length&&pos.length%9===0)
 const positions=Float32Array.from(pos)
 for(let i=0;i<col.length;i+=9){
    const kind=tags.get(col.slice(i,i+3).join())
    if(!kind)continue
    counts[kind]++
    const xyz=[i,i+3,i+6]
    const points=xyz.map(j=>[positions[j],positions[j+2]])
    const [a,b,c]=points
    const y=xyz.map(j=>positions[j+1])
    const lift=y.map((v,j)=>v-height(...points[j]))
    for(const l of openings){
       if(Math.abs(a[0]-l.a[0])>9||Math.abs(a[1]-l.a[1])>9)continue
       assert(!overlaps(points,l.path),'apron overlap '+[kind,l.fid,l.first,a])
    }
    if(kind==='grass')top=Math.max(top,...lift)
    if(kind==='grate'&&lift[0]>.01&&Math.abs(dist(a,b)-.8)<.001)rims.push([a,b])
    if(kind!=='shoulder')continue
    assert(cross(sub(b,a),sub(c,a))<0,'inverted shoulder '+a)
    insert(points)
    low=Math.min(low,...lift);high=Math.max(high,...lift)
    for(const ids of [[0,1],[1,2],[0,2],[0,1,2]]){
       const mean=fn=>ids.reduce((s,i)=>s+fn(i),0)/ids.length
       const delta=mean(i=>y[i])-height(mean(i=>points[i][0]),mean(i=>points[i][1]))
       drift=Math.max(drift,Math.abs(delta-mean(i=>lift[i])))
       low=Math.min(low,delta);high=Math.max(high,delta);probes++
    }
 }
}
assert(counts.shoulder>30000&&counts.grass>26000&&counts.litter>120000)
assert(low>.0048&&high<.0212&&drift<.00012&&top<.055,'vertical drift '+[low,high,drift,top])
// Each grate presents two 80 cm rims. Exactly one must meet the shoulder
// continuously. The metal remains uncovered on the inner side of that rim.
let matched=0,rimGap=0
assert.equal(rims.length,136)
for(let j=0;j<rims.length;j+=2){
 const [a,b]=rims[j],[c,d]=rims[j+1]
 const centers=[add(a,sub(b,a),.5),add(c,sub(d,c),.5)]
 assert(Math.abs(dist(...centers)-.494)<.00025)
 let sides=0
 for(let k=0;k<2;k++){
    const [l,r]=rims[j+k],toward=sub(centers[1-k],centers[k])
    if(distance(centers[k])>tolerance)continue
    for(let i=0;i<=60;i++){
       const p=add(l,sub(r,l),.00125+i*.9975/60)
       const gap=distance(p)
       assert(gap<tolerance&&distance(add(p,toward,.002))>tolerance,'grate seam '+[l,gap])
       rimGap=Math.max(gap,rimGap);matched++
    }
    sides++
 }
 assert.equal(sides,1,'unseated grate '+a)
}
// Trace the registered edge independently of the stations emitted by the
// model. Follow full mitres through bends instead of cutting corner chords.
const lanes=['Cherry Lane','Emily Lane','Sheerman Lane','Weaver Circle']
const handoff=[635.6279,-1090.1837]
let edges=0,bends=0,samples=0,nearCircle=0
const mouth=[]
for(const [name,t,p]of map.roads){
 if(t<0||!lanes.includes(name))continue
 const end=p.findIndex((x,i)=>!(i%2)&&x===649.7&&p[i+1]===-1088.3)
 for(const s of [-1,1]){
    let prev
    for(let k=2;k<p.length;k+=2){
       if(end>=0&&k>end)break
       const a=[p[k-2],p[k-1]],delta=sub([p[k],p[k+1]],a)
       const len=Math.hypot(...delta),n=Math.ceil(len/1.56)
       if(len<.2)continue
       const N=[-s*delta[1]/len,s*delta[0]/len]
       for(let j=0;j<n;j++){
          const f=(j+.5)/n,C=add(a,delta,f),P=add(C,N,edgeWidth(t,p,k,f)/2)
          const present=distance(P)<tolerance
          if(end>=0&&k===end&&s===1&&j>=4&&j<10)mouth.push(present)
          if(prev?.present&&present){
             const M=add(a,delta,j/n)
             const join=add(M,add(N,prev.N),edgeWidth(t,p,k,j/n)/2/(1+dot(N,prev.N)))
             if(landingGap(...join)>.34){
               for(const endpoint of [prev.P,P])for(let i=0;i<=20;i++){
                 const q=add(join,sub(endpoint,join),i/20)
                 if(landingGap(...q)<.34)continue
                 assert(distance(q)<tolerance,'road edge gap '+[name,k,s,j,q])
                 samples++
               }
               edges++;if(prev.k!==k)bends++
               if(dist(P,[292.91,-1620.45])<30)nearCircle++
             }
          }
          prev={P,N,k,present}
       }
    }
 }
}
// Allow the six stations to be transferred together to the south loop
// treatment at station 4/13. Reject either a partial handoff or a gap before.
assert(mouth.length===6&&mouth.every(v=>v===mouth[0]),'partial south curb tie '+mouth)
assert(distance(add(handoff,[-.9235,-.3835],.025))<tolerance,'south curb ends short')
const expected=mouth[0]?[2321,305,87,97460]:[2315,305,87,97208]
assert.deepEqual([edges,bends,nearCircle,samples],expected,'review shoulder scope and surveyed openings')
console.log(JSON.stringify({counts,probes,low,high,drift,top,grates:rims.length/2,matched,rimGap,
 edges,bends,nearCircle,samples,south:mouth[0]?'straight':'4/13'},null,2))
