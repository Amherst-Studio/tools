// Intersect each held-out transect with the actual road segments and the
// clipped triangles in the player paint stream. No source renderer calls.
import assert from 'node:assert/strict'
import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs'
import {stats,round} from './road-samples.mjs'
import baseline from '../src/map.json' with {type:'json'}
import sample from '../src/pleasant-registration.json' with {type:'json'}
import rules from '../Unity/Assets/Resources/RoadRules.json' with {type:'json'}
const player=process.argv[2]
const root='Unity/Assets/StreamingAssets/Amherst/'
function load(name){
 const path=name+'.bin',staged=read(root+path)
 if(!player)return staged
 const shipped=read(player+'/Contents/Resources/Data/StreamingAssets/Amherst/'+path)
 assert(shipped.equals(staged),name+' mismatch')
 return shipped
}
const {roads,nodes}=JSON.parse(load('routes')),paint=load('paint')
if(player)for(const key of ['world','index','grading','overpasses'])load(key)
const original=baseline.roads.filter(r=>r[1]>=0)
const path=r=>[...r[2529][2],...r[565][2].slice(2)]
const after=path(roads),before=path(original)
assert.equal(before.length,after.length)
assert.deepEqual(roads[2529][2].slice(-2),roads[565][2].slice(0,2))
const junction=roads[717][2].slice(0,2)
assert.deepEqual(junction,roads[691][2].slice(-2))
const node=nodes.find(([x,z])=>x===junction[0]&&z===junction[1])
assert(node&&node.length===6,'four connected approaches at Cherry Lane')
const faces=[[],[]]
for(const [i,j,off,n] of rules.index){
 if(i< -1||i>0||j< -13||j> -7)continue
 for(let k=off;k<off+n;k+=13){
   if(paint[k]>1)continue
   const tri=[]
   for(let a=k+1;a<k+13;a+=4)tri.push(i*144+paint.readUInt16LE(a)/400-4,j*144+paint.readUInt16LE(a+2)/400-4)
   faces[paint[k]].push([...tri,tri[0],tri[1]])
 }
}
const rows=[]
for(const [station,x,z,nx,nz,west,east,left,right,yellow] of sample.check){
 function cross(line){
   const hits=[]
   for(let k=2;k<line.length;k+=2){
     const u=line[k]-line[k-2],v=line[k+1]-line[k-1]
     const a=line[k-2]-x,b=line[k-1]-z,d=u*nz-v*nx
     if(Math.abs(d)<1e-7)continue
     const t=(b*nx-a*nz)/d
     if(t<0||t>1)continue
     const m=(b*u-a*v)/d
     if(Math.abs(m)<8)hits.push(m)
   }
   return hits
 }
 const [old]=cross(before),[shift]=cross(after)
 assert(Math.abs(old)<.001&&Math.abs(shift)<2)
 function center(triangles,expected){
   const h=triangles.flatMap(cross).filter(d=>Math.abs(d-expected)<1.25)
   if(!h.length)return null
   return (Math.min(...h)+Math.max(...h))/2
 }
 const mid=(left+right)*.5,edge=(west+east)*.5
 rows.push({station,x,z,left,right,yellow,mid,edge,old,shift,
   whiteW:center(faces[0],left),whiteE:center(faces[0],right),gold:center(faces[1],yellow)})
}
function error(a,b){
 const valid=rows.filter(p=>p[a]!=null&&p[b]!=null)
 return {n:valid.length,...(valid.length?stats(valid.map(p=>Math.abs(p[a]-p[b]))):{})}
}
const summary={junction,points:after.length/2,checks:rows.length,raw:error('old','mid'),packed:error('shift','mid'),
 west:error('whiteW','left'),east:error('whiteE','right'),center:error('gold','yellow'),town:error('shift','edge')}
console.log(summary)
mkdirSync('output/pleasant-study',{recursive:true})
write('output/pleasant-study/'+(player?'player':'bake')+'.json',JSON.stringify({summary,rows},(_,x)=>typeof x==='number'?round(x):x,2)+'\n')
assert.equal(summary.checks,149)
assert.equal(summary.packed.n,149)
assert(summary.packed.median<.09&&summary.packed.p95<.22&&summary.town.p95<.42)
for(const metric of [summary.west,summary.east,summary.center])assert(metric.n>=145&&metric.p95<.32)
