// Inspect the serialized campus triangles. A correct tag alone does not
// establish visibility when an opaque wall crosses the window in front.
import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {schoolFrame} from './school-sites.mjs'
const bytes=read('Unity/Assets/Resources/Places.bytes')
const frame=schoolFrame('wild'),brick=[],panes=new Map()
let offset=0
for(let site=0;site<4;site++){
 const size=bytes.readUInt32LE(offset)
 assert(size>0&&size%72===0)
 const p=new Float32Array(bytes.buffer,bytes.byteOffset+offset+4,size/8)
 const c=new Float32Array(bytes.buffer,bytes.byteOffset+offset+4+size/2,size/8)
 offset+=size+4
 const point=k=>[...frame.local(p[k],p[k+2]),p[k+1]]
 for(let k=0;k<p.length;k+=9){
   if(c[k]===-5){
     assert.equal(site,0,'Classroom material outside Wildwood')
     const id=c[k+1]
     assert(Number.isInteger(id))
     if(!panes.has(id))panes.set(id,[])
     for(let i=k;i<k+9;i+=3){
       assert(c[i]===-5&&c[i+1]===id)
       panes.get(id).push([...point(i),c[i+2]])
     }
   }
   if(site===0&&c[k]===1&&c[k+1]===0&&c[k+2]===1){
     const t=[point(k),point(k+3),point(k+6)]
     if(t.every(([,v])=>v>-.9&&v<.3))brick.push(t)
   }
 }
}
assert.equal(offset,bytes.length)
assert.equal(panes.size,135)
let front=0,windows=0,probes=0,minimum=Infinity
for(const [id,p] of panes){
 assert.equal(p.length,6)
 const y=p.map(q=>q[3]),span=Math.max(...y)-Math.min(...y)
 const isClass=Math.abs(span-1.97)<.001||Math.abs(span-1.75)<.001
 assert.equal(id>=512,isClass,'Wrong key on pane '+id)
 if(!isClass)continue
 windows++
 const [[U,V,H],[u],[,,h]]=p
 if(Math.abs(V)>.75)continue
 front++
 // The pane is planar. Compare its face with the depth of every piece
 // of the registered brick wall intersected by this normal ray.
 for(let i=0;i<16;i++)for(let j=0;j<8;j++){
   const x=U+(u-U)*(i+.5)/16,y=H+(h-H)*(j+.5)/8
   let nearest=Infinity
   for(const [[a,b,c],[d,e,g],[l,m,n]] of brick){
     const D=(d-a)*(n-c)-(l-a)*(g-c)
     if(Math.abs(D)<1e-9)continue
     const s=((x-a)*(n-c)-(l-a)*(y-c))/D,t=((d-a)*(y-c)-(x-a)*(g-c))/D
     if(s<0||t<0||s+t>1)continue
     nearest=Math.min(nearest,b+s*(e-b)+t*(m-b)-V)
   }
   assert(Number.isFinite(nearest)&&nearest>.05,'Missing or intersecting backing on pane '+id)
   minimum=Math.min(minimum,nearest)
   probes++
 }
}
assert.equal(windows,89)
assert.equal(front,24)
assert.equal(probes,3072)
console.log({windows,otherPanes:panes.size-windows,front,probes,minBrickClearanceM:minimum})
