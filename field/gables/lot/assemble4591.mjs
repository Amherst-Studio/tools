// Run from the repository root with Node 22.23.3.
// The two patches are data for this rehearsal, never applied to the checkout.
// The generators' only output is an in-memory map until the exact five hashes
// and packet coverage pass. The CLI then writes to a new cache directory.
import {readFileSync,writeFileSync,mkdirSync,realpathSync,existsSync} from 'node:fs'
import {join,resolve,dirname,relative,isAbsolute} from 'node:path'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {registerHooks} from 'node:module'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const here=dirname(fileURLToPath(import.meta.url))
const destination=process.argv[2]
assert(destination&&process.argv.length===3,'Pass one new directory under .cache, with its parent already present')
const root=resolve(destination),src='Unity/Assets/Resources/'
const inside=relative(realpathSync('.cache'),realpathSync(dirname(root)))
assert(!inside.startsWith('..')&&!isAbsolute(inside)&&!existsSync(root),'Output must be a fresh cache directory')
const output=join(root,src),digest=v=>createHash('sha256').update(v).digest('hex')
const path=id=>pathToFileURL('scripts/'+id).href
const expected={
 'Cherry.bytes':'dff0e78090f40c38704403cfc781fd39c9dfc5b487c143dd0c2a08fe8c86e6bc',
 'LoopPackets.bytes':'53b54d915eea7ecb3a8056ac1c8becffa88877de6066f53c02c736bad16329e8',
 'LoopPlants.json':'85b3c1a4089d4fecab655d7354901925669a97961d8816ba5219165e11ac338c',
 'YardSurface.bytes':'f340d6aa0651e9efc5503774728a52cb68de7b9fe4f04fcb7f12ba10d13ecc3e',
 'East.bytes':'d749d016bed5e96605bdb7384a12a12c46a33071283186e6d73cba58dbc9bf28'
}
const content=new Map(),local=id=>readFileSync('scripts/'+id,'utf8')
function patch(name,sha){
 const file=readFileSync(join(here,name),'utf8')
 assert.equal(digest(file),sha,name)
 for(const part of file.split(/^--- a\/scripts\//m).slice(1)){
   const [id,target,...rows]=part.trimEnd().split('\n')
   assert.equal(target,'+++ b/scripts/'+id)
   assert(/^[A-Za-z0-9/.-]+\.mjs$/.test(id)&&!id.includes('..')&&!content.has(id))
   const code=local(id).split('\n')
   let offset=0
   for(let i=0;i<rows.length;){
     const h=rows[i++].match(/^@@ -(\d+),(\d+) \+(\d+),(\d+) @@$/)
     assert(h,'Invalid unified patch '+id)
     const start=Number(h[1])-1+offset,before=[],after=[]
     assert.equal(start,Number(h[3])-1)
     while(i<rows.length&&!rows[i].startsWith('@@')){
       const row=rows[i++]
       assert([' ','+','-'].includes(row[0]))
       if(row[0]!=='+')before.push(row.slice(1))
       if(row[0]!=='-')after.push(row.slice(1))
     }
     assert.equal(before.length,Number(h[2]));assert.equal(after.length,Number(h[4]))
     assert.deepEqual(code.slice(start,start+before.length),before,'Check current source at '+id+':'+h[1])
     code.splice(start,before.length,...after)
     offset+=after.length-before.length
   }
   content.set(id,code.join('\n'))
 }
}
patch('register-yard.patch','61cc1b07fa0b0791c5fb773ae13099011db68ec2ded3f2885c68eda420b06bdc')
patch('deck.patch','287c63541e214c32a01f65aa6e347947c1b9dbfec9e685904a6f2541dc0310f3')
assert.equal(content.size,6)
const staged=new Map()
function sink(file,bytes){
 assert(file.startsWith(src))
 const name=file.slice(src.length),b=Buffer.from(bytes)
 assert(Object.hasOwn(expected,name)&&!staged.has(name),'Unexpected output '+name)
 assert.equal(digest(b),expected[name],name)
 staged.set(name,b)
}
function generated(file){
 assert(file.startsWith(src)&&staged.has(file.slice(src.length)))
 return staged.get(file.slice(src.length))
}
// Preserve the released generator body. Only its import bindings change.
// Cherry reads native/data and shares the real world, terrain and route files.
// loop-packets reads only the two byte streams emitted above and by itself.
for(const [id,sha,from,to] of [
 ['door-yard.mjs','6d8d0721d8af1c9e123e9b5abb0b643a22250ba1c5d58186c580936adeb4bf3a',
   "import {writeFileSync} from 'node:fs'","const {writeFileSync}=globalThis.__cherry4591"],
 ['cherry.mjs','a8e520f65f0165d26ab24e0d1ea51c6772ee7b8fcd7d824d976923c67ecec1e0',
   "import {readFileSync,writeFileSync} from 'node:fs'","import {readFileSync} from 'node:fs'\nconst {writeFileSync}=globalThis.__cherry4591"],
 ['loop-packets.mjs','4033b2d86183a5256b65cac63aef0b978c8d11d6336a3506ca603e3f67885316',
   "import {readFileSync,writeFileSync} from 'node:fs'","const {readFileSync,writeFileSync}=globalThis.__cherry4591"]
]){
 assert.equal(digest(local(id)),sha,'Writer changed '+id)
 const text=content.get(id)??local(id)
 assert.equal(text.split(from).length,2)
 content.set(id,text.replace(from,to))
}
const hooks=new Map(Array.from(content,([id,text])=>[path(id),text]))
assert(!Object.hasOwn(globalThis,'__cherry4591'))
globalThis.__cherry4591=Object.freeze({writeFileSync:sink,readFileSync:generated})
const hook=registerHooks({load(url,context,next){
 return hooks.has(url)?{shortCircuit:true,format:'module',source:hooks.get(url)}:next(url,context)
}})
try{
 await import(path('cherry.mjs'))
 await import(path('loop-packets.mjs'))
 const {loopSites}=await import(path('loop-sites.mjs'))
 const site=loopSites.get('723.7,-1126.1')
 assert.equal(site.townStructure,4591)
 assert.equal(site.rects.length,4)
 assert.equal(site.rects[0][5].length,44)
 assert.equal(site.drive.surface.id,1090)
 assert.deepEqual(site.drive.surface.walk.source,[2454])
 assert.equal(staged.size,5)
}finally{
 hook.deregister()
 delete globalThis.__cherry4591
}
mkdirSync(root)
mkdirSync(output,{recursive:true})
for(const [name,b] of staged)writeFileSync(join(output,name),b,{flag:'wx'})
const run=(command,args)=>execFileSync(command,args,{stdio:'inherit'})
run(process.execPath,['scripts/field/bend/check-shell.mjs',join(output,'Cherry.bytes')])
run(process.env.AMHERST_PYTHON||'.cache/alignment/tools/bin/python',['-IB',join(here,'check-registration.py'),output])
console.log('4591 isolated geometry only:',output,expected)
