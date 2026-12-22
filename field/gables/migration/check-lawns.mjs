// No write or world bake. Compare the predecessor and proposed PCI2 input
// buffers, independent of the higher resolution YardSurface revision.
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {readFileSync as read} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
const [study,...extra]=process.argv.slice(2)
assert(!extra.length)
const before='.source-versions/bend-release-01',module='scripts/front-lawns.mjs'
const source=(root,path)=>pathToFileURL(resolve(root,path)).href
const {lawns:legacy}=await import(source(before,module))
const overrides=new Map()
if(study)for(const path of [module,'scripts/loop-sites.mjs']){
 overrides.set(source('.',path),read(resolve(study,path),'utf8'))
}
const hook=registerHooks({load(path,context,next){
 if(overrides.has(path))return {format:'module',shortCircuit:true,source:overrides.get(path)}
 return next(path,context)
}})
try{
 const {lawns:fresh}=await import(source('.',module))
 const {loopSites}=await import(source('.','scripts/loop-sites.mjs'))
 const site=loopSites.get('723.7,-1126.1')
 assert.equal(site.townStructure,4591)
 assert.equal(site.drive.surface.landcover.id,1090)
 assert.equal(legacy.size,290)
 assert.deepEqual([...fresh.keys()],[...legacy.keys()])
 for(const [key,bytes] of legacy)assert(bytes.equals(fresh.get(key)),'shared lawn drift '+key)
 const sha=root=>createHash('sha256').update(read(resolve(root,'Unity/Assets/StreamingAssets/Amherst/surface.bin'))).digest('hex')
 assert.equal(sha('.'),sha(before))
 console.log('All 290 PCI2 input pages reproduce Bend. The signed surface.bin remains unchanged.')
}finally{hook.deregister()}