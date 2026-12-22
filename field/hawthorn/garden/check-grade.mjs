// Independent source, run ownership and geometry checks. Does not build
// the player or establish visual acceptance of the candidate.
import {readFileSync as read} from 'node:fs'
import {gardens,signed} from './garden.mjs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const selections=gardens(...process.argv.slice(2))
const cs=read(new URL('GablesGarden.cs',import.meta.url),'utf8')
const hook=read(new URL('hooks.patch',import.meta.url),'utf8')
assert(hook.includes('TakeBendHouse(i,firstRun,raw,buffers);\n+                    TransferGablesGarden(i,buffers);'))
assert(cs.includes('TakeStrollRun(b.groups[0],run.first,run.length);'))
assert(cs.includes('item.close=Make(transform,"Cherry garden "+packet,close,fronts[0]);'))
assert(cs.includes('item.far[g]=UploadSurface(part,-3);'))
assert(cs.includes('stroll.Add(item);'))
assert(!process.env.AMHERST_GRADE_INPUT)
const cwd=process.cwd()
process.chdir(signed)
const {height}=await import(pathToFileURL(resolve('scripts/graded-height.mjs')))
const {horizon}=await import(pathToFileURL(resolve('scripts/field/stroll/stone.mjs')))
height(674,-1075)
process.chdir(cwd)
const F=Math.fround
const report=[]
const facts=JSON.parse(read(signed+'/scripts/field/bend/distance/counts.json'))
for(const owner of [4,6,7]){
 const d=facts[owner]
 const sets=selections.filter(r=>r.owner===owner)
 const block=cs.split('case '+owner+':')[1].split('break;')[0]
 const spans=Array.from(block.matchAll(/\((\d+),(\d+)\)/g),m=>[+m[1],+m[2]])
 const [expected,hx,hz,count]=block.match(/expected=(\d+);hx=(\d+);hz=(-?\d+);count=(\d+);/).slice(1).map(Number)
 assert.equal(expected,d.total-d.moved-d.faces)
 assert.deepEqual(spans,sets.map(s=>[s.packed,s.n]))
 // Replay ascending in-place copies. Pre-existing unindexed roads and
 // paths remain unindexed. No topology of the complement is rebuilt.
 const all=Array.from({length:expected},(_,i)=>i),kept=all.slice(),moved=[]
 let at=0,remain=0
 for(const [first,n]of spans){
   moved.push(...kept.slice(first,first+n))
   kept.copyWithin(remain,at,first)
   remain+=first-at
   at=first+n
 }
 kept.copyWithin(remain,at)
 kept.length=expected-count
 assert.equal(moved.length,count)
 const set=new Set(moved)
 assert.equal(set.size,count)
 assert.deepEqual(kept,all.filter(i=>!set.has(i)))
 for(const [j,v]of kept.entries())assert.equal(j,v-spans.reduce((s,[first,n])=>s+(v>=first+n?n:0),0))
 const points=sets.flatMap(g=>g.faces).map(t=>t.xyz)
 const left=hx*72,top=hz*72
 const z=Array.from({length:625},(_,i)=>F(height(left+3*(i%25),top+3*(i/25|0))))
 function grade([x,y,v],dx,dz){
   assert(left<=x&&x<left+72&&top<=v&&v<top+72)
   let a=F((x-left)/dx),b=F((v-top)/dz)
   const step=dx/3,row=25*dz/3,k=(a|0)*step+(b|0)*row
   a=F(a-(a|0));b=F(b-(b|0))
   const u=z[k+step],w=z[k+row]
   return F(F(a+b)<=1?F(F(u*a)+F(w*b))+F(z[k]*F(F(1-a)-b)):
     F(F(u*F(1-b))+F(w*F(1-a)))+F(z[k+step+row]*F(F(a+b)-1)))
 }
 let maxError=0,minimum=Infinity,low=Infinity,high=-Infinity
 for(const dx of [6,12,36])for(const dz of [6,12,36]){
   for(const face of points){
      const [a,b,c]=face.map(p=>{
        const [x,y,v]=p,original=height(x,v),target=horizon(x,v,dx,dz)
        const newY=F(F(grade(p,dx,dz)-F(.54))+F(y-grade(p,3,3)))
        maxError=Math.max(maxError,Math.abs(newY-target-(y-original)))
        if(y<=original){low=Math.min(low,original-target);high=Math.max(high,original-target)}
        return [x,newY,v]
      })
      const ax=b[0]-a[0],ay=b[1]-a[1],az=b[2]-a[2],bx=c[0]-a[0],by=c[1]-a[1],bz=c[2]-a[2]
      minimum=Math.min(minimum,Math.hypot(F(F(ay*bz)-F(az*by)),F(F(ax*bz)-F(az*bx)),F(F(ax*by)-F(ay*bx))))
   }
 }
 assert(maxError<.00005&&minimum>0)
 report.push({owner,count,remaining:kept.length,farFaces:count*9,maxError,minimum,low,high})
}
console.table(report)
console.log('Partition replay and all 9 grid shapes passed for each owner.')

