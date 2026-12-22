// Inspect the road graph, tire paths and paint triangles used by Unity.
import assert from 'node:assert/strict'
import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs'
import {stats,round,line,profile,angle} from './road-samples.mjs'
import {height} from './graded-height.mjs'
import {terrain} from './terrain.mjs'
import fit from '../src/grantwood-registration.json' with {type:'json'}
import rules from '../Unity/Assets/Resources/RoadRules.json' with {type:'json'}
import raw from '../src/map.json' with {type:'json'}
const player=process.argv[2]
const base='Unity/Assets/StreamingAssets/Amherst/'
function fetchPack(file){
  const dir=player?player+'/Contents/Resources/Data/StreamingAssets/Amherst/':base
  const bytes=read(dir+file+'.bin')
  if(player)assert(bytes.equals(read(base+file+'.bin')),file+' differs in app')
  return bytes
}
const {roads,nodes}=JSON.parse(fetchPack('routes')),paint=fetchPack('paint')
if(player)for(const name of ['grading','index','world','overpasses','aprons'])fetchPack(name)
const old=raw.roads.filter(r=>r[1]>=0)
const points=roads[871][2],n=points.length
assert.equal(n,16)
assert.deepEqual(points,[...fit.steps.flatMap(([,,x,z])=>[x,z]),...fit.end])
const affected=new Set([565,578,709,831,832,871,2007])
const same=(p,i,x,z)=>p[i]===x&&p[i+1]===z
// Route hops in both directions must still exist after moving each shared
// node. The private drives may be outside the navigable component.
let ties=0
for(const [x,z,u,v]of fit.steps){
  let count=0
  for(const [id,[,,p]]of old.entries())for(let k=0;k<p.length;k+=2){
    if(!same(p,k,x,z))continue
    assert(affected.has(id)&&roads[id][2].some((_,i,a)=>!(i%2)&&same(a,i,u,v)),'disconnected way '+id)
    count++
  }
  const at=nodes.findIndex(r=>same(r,0,u,v))
  assert(at>=0&&nodes[at].length>=4)
  for(const adj of nodes[at].slice(2))assert(nodes[adj].slice(2).includes(at),'one-sided arc')
  if(count>1)ties++
}
assert.equal(ties,5)
assert.deepEqual(roads[4863][2].slice(0,2),fit.end)
const main=line(points),before=line(old[871][2])
const faces=[[],[]]
for(const [i,j,offset,length]of rules.index){
  if(i!==0||j< -16||j> -13)continue
  for(let k=offset;k<offset+length;k+=13){
    if(paint[k]>1)continue
    const tri=[]
    for(let pos=k+1;pos<k+13;pos+=4)tri.push(i*144+paint.readUInt16LE(pos)/400-4,j*144+paint.readUInt16LE(pos+2)/400-4)
    faces[paint[k]].push([...tri,tri[0],tri[1]])
  }
}
function transect(x,z,nx,nz){
  const cross=p=>{
    const hits=[]
    for(let k=2;k<p.length;k+=2){
      const a=p[k-2]-x,b=p[k-1]-z,u=p[k]-p[k-2],v=p[k+1]-p[k-1]
      const d=u*nz-v*nx
      if(Math.abs(d)<1e-10)continue
      const t=(b*nx-a*nz)/d
      if(t<0||t>1)continue
      const gap=(b*u-a*v)/d
      if(Math.abs(gap)<9)hits.push(gap)
    }
    return hits
  }
  const center=(color,target)=>{
     const hits=faces[color].flatMap(cross).filter(q=>Math.abs(q-target)<1.2)
     return hits.length?(Math.min(...hits)+Math.max(...hits))/2:null
  }
  return {cross,center}
}
const rows=fit.check.map(([station,x,z,nx,nz,west,east,left,right,yellow])=>{
  const {cross,center}=transect(x,z,nx,nz)
  const [shift]=cross(points),[oldShift]=cross(old[871][2])
  assert(Math.abs(oldShift)<.002&&Math.abs(shift)<1.5)
  return {station,x,z,nx,nz,left,right,yellow,west,east,oldShift,shift,
    mid:(left+right)*.5,town:(west+east)*.5,whiteW:center(0,left),whiteE:center(0,right),gold:center(1,yellow)}
})
const diff=(a,b)=>{const valid=rows.filter(q=>q[a]!=null&&q[b]!=null);return {count:valid.length,...stats(valid.map(q=>Math.abs(q[a]-q[b])))}}
const run=line([...roads[565][2].slice(-4,-2),...points,...roads[4863][2].slice(2,4)])
const turns=run.parts.slice(1).map((a,i)=>angle([a.u,a.v],[run.parts[i].u,run.parts[i].v]))
const summary={metres:round(main.s),ties,checks:rows.length,before:diff('oldShift','mid'),packed:diff('shift','mid'),town:diff('shift','town'),
   west:diff('whiteW','left'),east:diff('whiteE','right'),yellow:diff('gold','yellow'),
   bend:round(Math.max(...turns)),rawGrade:profile(main,terrain),grade:profile(main,height)}
console.log(summary)
assert(!fit.fit.some(r=>fit.check.some(q=>Math.abs(r[0]-q[0])<2)))
assert(rows.length>=60&&summary.packed.count===rows.length&&summary.packed.p95<.2&&summary.packed.median<.1)
assert(summary.bend<1.5&&summary.grade.max<1.3&&summary.grade.p95<summary.rawGrade.p95)
for(const a of [summary.west,summary.east,summary.yellow])assert(a.count===rows.length&&a.p95<.36)
// Extra stations across the two openings, outside the fitted paint samples.
for(const [m,w,e]of [[3,true,false],[10,true,false],[23,true,true],[141,true,true],[152,false,true],[157,false,true],[166,true,true],[192,true,true],[229,true,true],[299,true,true]]){
   const p=main.at(m),q=main.at(m,1),{center}=transect(...p,q[0]-p[0],q[1]-p[1])
   assert.equal(center(0,-3.4)!=null,w,'west station '+m)
   assert.equal(center(0,3.4)!=null,e,'east station '+m)
   assert(Math.abs(center(1,0)??Infinity)<.04,'yellow station '+m)
}
const path='output/grantwood-study/'
mkdirSync(path,{recursive:true})
write(path+(player?'player':'bake')+'.json',JSON.stringify({summary,rows},(_,v)=>typeof v==='number'?+v.toFixed(4):v,2)+'\n')
