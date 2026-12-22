// Use the emitted zlib packet untouched, keeping the original absolute
// index offsets. Read exactly the eight neighboring slices requested by
// check-orchard. Nothing is regenerated or written by this test.
import {readFileSync as read,openSync,closeSync,readSync} from 'node:fs'
import {registerHooks} from 'node:module'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {inflateSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
const pack=process.argv[2]+'/',folder=pack+'cells/',contact=fileURLToPath(new URL('../contact/',import.meta.url))
const old='.source-versions/bend-release-01/Unity/Assets/StreamingAssets/Amherst/'
const json=p=>JSON.parse(read(p))
const prior=json(old+'index.bin'),projected=json(folder+'index.bin')
const keys=new Map(Object.entries(projected).map(([k,[at]])=>[at,k]))
const cell=read(folder+'5,-8.zlib'),seen=new Set()
assert.equal(createHash('sha256').update(cell).digest('hex'),json(folder+'manifest.json').sha256.zlib)
const fd=openSync(old+'world.bin','r')
const stream={subarray(start,end){
 const key=keys.get(start)
 assert(key&&!seen.has(key))
 seen.add(key)
 const [at,n]=prior[key]
 assert.equal(projected[key][1],end-start)
 if(key==='5,-8'){
   assert.equal(cell.length,end-start)
   assert.equal(inflateSync(cell).length,projected[key][2])
   return cell
 }
 const buf=Buffer.alloc(n)
 assert.equal(n,end-start)
 assert.equal(readSync(fd,buf,0,n,at),n)
 return buf
}}
const source=read(pack+'scripts/check-orchard.mjs','utf8')
const js=source.replace("'Unity/Assets/Resources/'","'"+pack+"Unity/Assets/Resources/'")
 .replace("'Unity/Assets/StreamingAssets/Amherst/'","'"+folder+"'")
 .replace("world=read(base+'world.bin')","world=globalThis.packedStream")
assert(js.includes('world=globalThis.packedStream'))
const entry=pathToFileURL('scripts/check-orchard.mjs').href
const hooks=registerHooks({load(url,context,next){
 return url===entry?{format:'module',source:js+'\n'+read(contact+'extra.mjs','utf8'),shortCircuit:true}:next(url,context)
}})
globalThis.packedStream=stream
try{
 await import(entry)
 assert.equal(seen.size,9)
 console.log('Replayed 5,-8.zlib at canonical offset and 8 untouched adjacent packets')
}finally{delete globalThis.packedStream;hooks.deregister();closeSync(fd)}
