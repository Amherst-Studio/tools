// Replay the three unabridged readers on a 4591 study before a new player
// exists. Open only two world slices. No writable asset paths or live masks.
import {readFileSync as read,openSync,readSync,closeSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {registerHooks} from 'node:module'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'

const [folder,masks=folder+'/mask',loop=folder+'/scripts/check-loop.mjs',...extra]=process.argv.slice(2)
assert(folder&&!extra.length)
process.argv.length=2
const prior='.source-versions/bend-release-01/'
const path='Unity/Assets/StreamingAssets/Amherst/'
const index=JSON.parse(read(folder+'/cells/index.bin'))
const old=JSON.parse(read(prior+path+'index.bin'))
const keys=['4,-8','5,-8'],seen=new Set()
const stream={subarray(at,end){
 const key=keys.find(k=>index[k][0]===at)
 assert(key&&!seen.has(key));seen.add(key)
 const [offset,n,plain]=index[key]
 assert.equal(offset+n,end)
 let blob
 if(key==='5,-8')blob=read(folder+'/cells/5,-8.zlib')
 else{
  assert.deepEqual(index[key],old[key])
  const fd=openSync(prior+path+'world.bin','r')
  blob=Buffer.alloc(n)
  try{assert.equal(readSync(fd,blob,0,n,at),n)}finally{closeSync(fd)}
 }
 assert.equal(blob.length,n)
 assert.equal(inflateSync(blob).length,plain)
 return blob
}}
const files=new Map()
const add=(key,text)=>files.set(pathToFileURL(resolve('scripts',key+'.mjs')).href,text)
add('loop-sites',read(folder+'/scripts/loop-sites.mjs','utf8'))
const checks=['check-loop','pavement/drive-check','pavement/orchard-check']
for(const key of checks){
 const source=read(key==='check-loop'?loop:resolve('scripts',key+'.mjs'),'utf8')
 assert(source.includes("import {readFileSync as read"))
 add(key,source.replace("import {readFileSync as read", "const read=globalThis.readStudy\nimport {readFileSync as unused"))
}
const touched=new Set()
globalThis.readStudy=file=>{
 if(file==='src/lane-fronts.json')return read(prior+file)
 touched.add(file)
 if(file===path+'index.bin')return read(folder+'/cells/index.bin')
 if(file===path+'world.bin')return stream
 if(file===path+'walks.bin'||file==='Unity/Assets/Resources/CurbMargins.bytes')return read(masks+'/'+file)
 assert(/^Unity\/Assets\/Resources\/(?:Cherry\.bytes|YardSurface\.bytes|LoopPlants\.json)$/.test(file),file)
 return read(folder+'/'+file)
}
const hooks=registerHooks({load(url,context,next){
 if(files.has(url))return {format:'module',source:files.get(url),shortCircuit:true}
 return next(url,context)
}})
try{
 for(const key of checks)await import(pathToFileURL(resolve('scripts',key+'.mjs')))
 assert.equal(touched.size,7);assert.equal(seen.size,2)
 console.log('4591 candidate. Both cell slices, both masks, all three property resources and registered source passed.')
}finally{hooks.deregister();delete globalThis.readStudy}
