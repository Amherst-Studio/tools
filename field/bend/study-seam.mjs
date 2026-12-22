// Measure the existing paving and the proposal without re-baking assets.
// Run from the project root with the signed Bend lot and proposed lot.json.
import {Model} from '../../../src/models.js'
import {loopSites} from '../../loop-sites.mjs'
import {loopApron,terrainPatch} from '../../hillside.mjs'
import {height} from '../../graded-height.mjs'
import {horizon,split} from '../stroll/stone.mjs'
import {lot4591} from './entry.mjs'
import assert from 'node:assert/strict'
const site=loopSites.get('723.7,-1126.1')
const f=Math.fround
function generated(surface){
 const drive=new Model(),walk=new Model(),side=new Model()
 loopApron(drive,{...site.drive,surface})
 for(const t of surface.walk.triangles)terrainPatch(walk,t,.036,(_,points)=>{
   for(const [x,y,z] of points){walk.pos.push(x,y,z);walk.col.push(-17,x/3.4,z/3.4)}
 })
 const path=surface.walk.ring
 const at=([x,z],lift)=>[x,height(x,z)+lift,z]
 for(const [i,a] of path.entries()){
   const b=path[(i+1)%path.length]
   side.quad(at(a,-.039),at(a,.036),at(b,.036),at(b,-.039),'#857f77')
 }
 return [[-2,drive],[-17,walk],[0,side]]
}
function inspect(surface){
 const result={}
 for(const [tag,m] of generated(surface)){
   const edges=[[],[]],count={}
   for(let i=0;i<m.pos.length;i+=9){
     const tri=[0,3,6].map(j=>{
       const [x,y,z]=m.pos.slice(i+j,i+j+3).map(f)
       return [x,y,z,y-height(x,z),...m.col.slice(i+j,i+j+3).map(f)]
     })
     for(const poly of (tag?[tri]:split(split([tri],1/72,0),0,1/72))){
       const hx=Math.floor(poly.reduce((s,p)=>s+p[0],0)/poly.length/72)
       assert(hx===9||hx===10)
       const edge=poly.filter(t=>t[0]===720).sort((a,b)=>a[2]-b[2])
       if(tag&&edge.length===2)edges[hx-9].push(edge)
       for(const ring of tag?[poly]:split(split(split([poly],1/3,0),0,1/3),1/3,1/3))for(let j=2;j<ring.length;j++){
          const [a,b,c]=[ring[0],ring[j-1],ring[j]].map(([x,y,z,lift])=>[f(x),tag?y:f(height(f(x),f(z))+lift),f(z)])
          const [X,Y,Z]=b.map((t,k)=>t-a[k]),[u,v,w]=c.map((t,k)=>t-a[k])
          if(Math.hypot(Y*w-Z*v,Z*u-X*w,X*v-Y*u)>1e-11)count[hx]=(count[hx]||0)+1
       }
     }
   }
   assert.deepEqual(edges[0],edges[1])
   const stations=Array.from(new Map(edges[0].flat().map(([x,y,z,lift])=>[z,[z,y,
     Math.min(...[6,12,36].map(d=>horizon(x,z,6,d)))-.16,
     Math.max(...[6,12,36].map(d=>y-horizon(x,z,6,d)-lift))
   ]])).values())
   result[tag]={source:m.pos.length/9,near:count,stations}
 }
 return result
}
const original=inspect(site.drive.surface),proposed=inspect(lot4591)
assert.deepEqual(original[-2].near,{9:217})
assert.deepEqual(original[-17].near,{9:22,10:24})
assert.deepEqual(original[0].near,{9:42,10:58})
assert.deepEqual(proposed[0].near,{9:32,10:60})
assert.deepEqual(proposed[-2].near,{9:215,10:2})
assert.deepEqual(proposed[-17].near,{9:21,10:25})
assert.equal(proposed[-2].stations.length,2)
assert.equal(proposed[-17].stations.length,3)
console.log(JSON.stringify({original,proposed},null,1))
