// Recalculate ground-relative lifts BEFORE GableTour. Original control
// screenshots, XZ coordinates, lens FOV and aim directions stay untouched.
// node match.mjs "Amherst Schoolyard.app" --inspect
// node match.mjs NEW_PLAYER.app NEW_DIRECTORY
import assert from 'node:assert/strict'
import {readFileSync as read,writeFileSync as write,mkdirSync,existsSync} from 'node:fs'
import {resolve,join,basename} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'

export const sha=buf=>createHash('sha256').update(buf).digest('hex')
const f=Math.fround
const dataDir=p=>p.endsWith('.app')?join(p,'Contents/Resources/Data/StreamingAssets/Amherst'):p
const frozen=dataDir('Amherst Schoolyard.app')
const pins={
  'survey.bin':'ce0a6150ea084c608bd0bfaeb3ad3df5958941e723d750feedccec9571fd4899',
  'grading.bin':'45b14d165c68990ca4917d1276a27d925cb018afe57dbfbc77cc948ddad462ea',
  'overpasses.bin':'9b3419bfc74e70071cf3f7ede40eb7eefa8acfdb62f558785de6ea567d58a852'
}
const pinned=name=>{
 const b=read(join(frozen,name))
 assert.equal(sha(b),pins[name],'Schoolyard control changed '+name)
 return b
}
const roundEven=value=>value%1===.5||value%1===-.5?2*Math.round(value/2):Math.round(value)
// Mirror Overpasses + WorldData.Height at these camera locations only.
// At 3 m vertices the survey interpolation is an integer quarter-sample.
function terrain(survey,grades,overpasses){
 const pages=new Map(),over=new Map()
 for(let p=0;p<grades.length;p+=4612)pages.set(grades.readUInt32LE(p),p+4)
 const {vertices}=JSON.parse(overpasses)
 for(let j=0;j<vertices.length;j+=2)over.set(vertices[j],vertices[j+1])
 function vertex(i,j){
   const x=(i>>1),z=(j>>1),k=2*(x+z*5500),get=off=>survey.readInt16LE(k+2*off)
   const sum=get(0)+get(i&1)+get((j&1)*5500)+get((j&1)*5500+(i&1))
   const s=f(f(sum*f(.0125))-95)
   const page=pages.get((i/48|0)+(j/48|0)*256)
   const fixed=over.get(i+j*11000)
   const mm=fixed!==undefined?roundEven(f(fixed-f(s*1000))):page?grades.readInt16LE(page+2*(i%48+48*(j%48))):0
   return f(s+f(mm*f(.001)))
 }
 return (X,Z)=>{
   assert(X>20&&X<75&&Z> -160&&Z<350,'Outside Wildwood camera section')
   const x=f(f(f(X)+10800)/3),z=f(f(f(Z)+9300)/3)
   const i=Math.floor(x),j=Math.floor(z),u=f(x-i),v=f(z-j)
   const a=vertex(i+1,j),b=vertex(i,j+1)
   return f(u+v)<=1?f(f(f(a*u)+f(b*v))+f(vertex(i,j)*f(f(1-u)-v))):
     f(f(f(a*f(1-v))+f(b*f(1-u)))+f(vertex(i+1,j+1)*f(f(u+v)-1)))
 }
}
export function cameraRows(buffer){
 return buffer.toString().trim().split(/\r?\n/).map(row=>{
  const [id,...p]=row.split(',')
  assert(/^[a-z0-9-]+$/.test(id)&&p.length===7&&p.every(x=>Number.isFinite(+x)),'Bad GableTour camera '+row)
  return {id,row,p:p.map(Number)}
 })
}
export function matched(input,csv='views.csv'){
 const requested=resolve(input),raw=basename(requested)==='overpasses.bin'
 const dir=raw?frozen:dataDir(requested)
 const survey=pinned('survey.bin'),grades=pinned('grading.bin'),control=pinned('overpasses.bin')
 if(resolve(dir)!==resolve(frozen)){
   for(const name of ['survey.bin','grading.bin'])
     assert.equal(sha(read(join(dir,name))),pins[name],'This helper expects unchanged '+name)
 }
 const change=read(raw?requested:join(dir,'overpasses.bin'))
 const before=terrain(survey,grades,control),after=terrain(survey,grades,change)
 const source=read(new URL(csv,import.meta.url))
 const records=[],lines=[]
 for(const {id,row,p:[x,z,X,Z,y,fov,t]} of cameraRows(source)){
   const old=[before(x,z),before(X,Z)],now=[after(x,z),after(X,Z)]
   const panel=row.split(','),absolute=[],error=[]
   for(const [j,n] of [5,7].entries()){
     const a=f(old[j]+f(+panel[n]))
     if(old[j]!==now[j])panel[n]=String(+f(a-now[j]).toFixed(8))
     absolute.push(a);error.push(Math.abs(f(now[j]+f(+panel[n]))-a))
   }
   assert(Math.max(...error)<.00001,'Unmatched elevation '+id)
   lines.push(panel.join(','))
   records.push({id,absolute,offsets:old.map((v,j)=>v-now[j]),error})
 }
 const content=lines.join('\n')+'\n'
 return {content,report:{source:sha(source),matched:sha(content),oldGround:pins['overpasses.bin'],newGround:sha(change),records}}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [input,out]=process.argv.slice(2)
 assert(input&&out,'Expected .app, StreamingAssets/Amherst directory or an overpasses.bin followed by --inspect or a new output directory')
 const sets=['views.csv','supplement.csv'].filter(n=>existsSync(new URL(n,import.meta.url)))
 const outputs=sets.map(csv=>({csv,...matched(input,csv)}))
 if(out!=='--inspect'){
   assert(!existsSync(out),'Use a fresh camera directory')
   mkdirSync(out)
   for(const {csv,content,report} of outputs){
     write(join(out,csv),content,{flag:'wx'})
     write(join(out,csv+'.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'})
   }
 }
 console.log(JSON.stringify(outputs.map(({csv,report:r})=>({csv,output:out,sha:r.matched,views:r.records.length,
   adjusted:r.records.filter(v=>v.offsets.some(Boolean)).length,
   largestLift:Math.max(...r.records.flatMap(v=>v.offsets.map(Math.abs))),
   residual:Math.max(...r.records.flatMap(v=>v.error))})),null,2))
}
