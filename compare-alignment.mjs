// Optional cross-build audit. Point the first argument at the earlier
// .app. Read the two signed bundles directly, without accessing save data.
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import {deepStrictEqual as same,ok} from 'node:assert'
import {createHash} from 'node:crypto'
import fit from '../src/cherry-registration.json' with {type:'json'}
import {terrain} from './terrain.mjs'
const hash=b=>createHash('sha256').update(b).digest('hex')
const bundle=dir=>{
 const file=name=>read(dir+'/Contents/Resources/Data/StreamingAssets/Amherst/'+name+'.bin')
 const input=file('routes'),routes=JSON.parse(input)
 const corrections=new Map(),g=file('grading')
 for(let i=0;i<g.length;i+=4612)corrections.set(g.readUInt32LE(i),new Int16Array(g.buffer,g.byteOffset+i+4,2304))
 function vertex(x,y){
   const grid=corrections.get(Math.floor(x/48)+Math.floor(y/48)*256)
   return terrain(x*3-10800,y*3-9300)+.001*(grid?.[(y%48)*48+x%48]||0)
 }
 function height(x,y){
   const X=(x+10800)/3,Y=(y+9300)/3,i=Math.floor(X),j=Math.floor(Y),s=X-i,t=Y-j
   return s+t<=1?vertex(i,j)*(1-s-t)+vertex(i+1,j)*s+vertex(i,j+1)*t:vertex(i+1,j+1)*(s+t-1)+vertex(i+1,j)*(1-t)+vertex(i,j+1)*(1-s)
 }
 function lane(id){
    const p=routes.roads[id][2],err=[],step=2.73,line=[]
    let t=.86,meters=0
    for(let k=2;k<p.length;k+=2){
       const x=p[k-2],y=p[k-1],dx=p[k]-x,dy=p[k+1]-y,d=Math.hypot(dx,dy)
       if(!d)continue
       meters+=d
       for(;t<d;t+=step)line.push([x+dx*t/d,y+dy*t/d])
       t-=d
    }
    for(const offset of [-1.36,1.36]){
       const tracks=line.map(([x,y],i)=>{
          const a=line[Math.max(i-1,0)],b=line[Math.min(i+1,line.length-1)],u=b[0]-a[0],v=b[1]-a[1],k=offset/(Math.hypot(u,v)||1)
          return height(x-v*k,y+u*k)
       })
       for(let k=2;k<tracks.length;k++)err.push(Math.abs(tracks[k]-2*tracks[k-1]+tracks[k-2])*100/step)
    }
    err.sort((a,b)=>a-b)
    return {meters:+meters.toFixed(2),samples:err.length,p95:+err[Math.floor(err.length*.95)].toFixed(3),max:+err.at(-1).toFixed(3),above3:err.filter(v=>v>3).length}
 }
 return {file,routes,lane,digest:hash(input)}
}
const old=bundle(process.argv[2]),current=bundle(process.argv[3]||'Amherst.app')
const a=old.routes,b=current.routes
same(a.stops,b.stops);same(a.nodes.length,b.nodes.length);same(a.roads.length,b.roads.length)
const changes=new Map(fit.steps.map(([x,z,u,v])=>[[x,z].join(),[u,v]])),altered=[]
for(const [id,[x,z,...routes]]of a.nodes.entries()){
 const n=b.nodes[id],pt=changes.get([x,z].join())
 same(n,[...(pt||[x,z]),...routes])
 if(pt)altered.push(id)
}
same(altered.length,97)
const streets=[]
for(const [id,row]of a.roads.entries()){
 const newer=b.roads[id]
 if(JSON.stringify(row)===JSON.stringify(newer))continue
 same(row.slice(0,2),newer.slice(0,2))
 same(row[2].length,newer[2].length)
 streets.push({name:row[0],id,before:old.lane(id),after:current.lane(id)})
}
same(streets.map(r=>r.id),[684,717,965,995])
const fixed={}
for(const name of ['heights','survey','college','kit','inlet','mill']){
 fixed[name]=hash(old.file(name))
 same(fixed[name],hash(current.file(name)))
}
const report={previousRoutes:old.digest,currentRoutes:current.digest,roads:b.roads.length,nodes:b.nodes.length,sameNeighbors:b.nodes.length,movedNodes:altered.length,identicalStops:b.stops.length,identicalAssets:fixed,gradeChange:'absolute percentage points per 2.73 m of centreline, sampled at offsets of +/-1.36 m',streets}
console.log(streets)
write('output/alignment-study/bundles.json',JSON.stringify(report,null,2)+'\n')
