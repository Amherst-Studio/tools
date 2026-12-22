// Run a single generation pass in a fresh project-local staging directory.
// Inputs remain live. Only approved replacements are copied after review.
import fs from 'node:fs'
import {syncBuiltinESMExports} from 'node:module'
import {resolve,relative,dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const root=process.cwd(),dir=process.env.AMHERST_STAGE
assert(/^\.cache\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9_-]+$/.test(dir))
assert(!fs.existsSync(dir),'Use an unused stage')
const where=f=>{
 const rel=relative(root,resolve(f instanceof URL?fileURLToPath(f):f))
 assert(rel.startsWith('Unity/Assets/')||rel.startsWith('output/'),'Refusing staging output '+rel)
 return join(dir,rel)
}
const {writeFileSync:write,readFileSync:read,mkdirSync:mkdir}=fs
mkdir(dir)
const kit='Unity/Assets/StreamingAssets/Amherst/kit.bin'
let firstKit=false,consumed=false
fs.readFileSync=(f,...args)=>{
 if(firstKit&&f===kit){consumed=true;return read(where(kit),...args)}
 return read(f,...args)
}
fs.writeFileSync=(f,b,o)=>{
 const target=where(f)
 mkdir(dirname(target),{recursive:true})
 // native-houses reopens the just-generated kit, replaces the house
 // variants and persists the remainder without modification.
 if(f===kit&&consumed){
   consumed=false
   firstKit=false
 }else{
   assert(!fs.existsSync(target),'Duplicate staged output '+target)
   if(f===kit)firstKit=true
 }
 return write(target,b,o)
}
fs.mkdirSync=(f,o)=>mkdir(where(f),{recursive:true})
syncBuiltinESMExports()
