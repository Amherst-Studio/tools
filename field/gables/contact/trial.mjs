// Node 22, launched from the repository root. Read only. Exercise the
// staged check against actual Cherry and a nine-cell in-memory overlay.
import {readFileSync as read,openSync,closeSync,readSync} from 'node:fs'
import {registerHooks} from 'node:module'
import {inflateSync,deflateSync} from 'node:zlib'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
const pack=process.argv[2]+'/',stage=fileURLToPath(new URL('./',import.meta.url)),prior='.source-versions/bend-release-01/'
const json=x=>JSON.parse(read(x))
const resources='Unity/Assets/Resources/',stream='Unity/Assets/StreamingAssets/Amherst/'
const state=p=>json(p+resources+'LoopPlants.json')
const before=state(prior),after=state(pack)
const other=o=>{
 const v=structuredClone(o)
 for(const k of ['floors','rails','stairs'])v.lots[k]=v.lots[k].filter(row=>(row.id||row.at(-1))!==7741)
 return v
}
assert.equal(JSON.stringify(other(before)),JSON.stringify(other(after)))
assert.equal(before.lots.rails.length-after.lots.rails.length,6)
assert.equal(before.lots.floors.length-after.lots.floors.length,9)
const row=after.lots.stairs.find(s=>s.id===7741)
assert.equal(row.probes.length,11)
console.log('LoopPlants minus 7741 equal',createHash('sha256').update(JSON.stringify(other(after))).digest('hex'))
const local=path=>pathToFileURL('scripts/'+path+'.mjs').href
const files=new Map([[local('loop-sites'),read(pack+'scripts/loop-sites.mjs','utf8')]])
const hook=registerHooks({load(url,context,nextLoad){
 if(files.has(url))return {format:'module',shortCircuit:true,source:files.get(url)}
 return nextLoad(url,context)
}})
try{
 const {loopBoxes}=await import(local('loop-sites'))
 const entries=json(prior+stream+'index.bin'),fd=openSync(prior+stream+'world.bin','r')
 const blocks=[],index={}
 let offset=0
 for(let i=3;i<=5;i++)for(let j=-9;j<=-7;j++){
   const key=[i,j].join(), [off,n]=entries[key]
   let blob=Buffer.alloc(n)
   assert.equal(readSync(fd,blob,0,n,off),n)
   if(key==='5,-8'){
      const data=inflateSync(blob),end=data.readUInt32LE()+4
      const meta=JSON.parse(data.subarray(4,end))
      const old=json('scripts/field/stroll/next/plan.json').sites['4591'].physical.oldBoxes
      assert.deepEqual(meta[1].slice(4),old.map(q=>q[1]))
      const next=loopBoxes([723.7,-1126.1])
      assert.equal(next.length,4)
      meta[1].splice(4,2,...next)
      const payload=Buffer.from(JSON.stringify(meta)),len=Buffer.alloc(4)
      len.writeUInt32LE(payload.length)
      blob=deflateSync(Buffer.concat([len,payload,data.subarray(end)]))
   }
   index[key]=[offset,blob.length]
   blocks.push(blob);offset+=blob.length
 }
 closeSync(fd)
 // Change only the three data sources. Retain the checker logic byte-for-byte.
 const source=read(pack+'scripts/check-orchard.mjs','utf8')
 const js=source.replace("dir='Unity/Assets/Resources/'","dir='"+pack+resources+"'")
   .replace("JSON.parse(read(base+'index.bin')),world=read(base+'world.bin')","globalThis.test7741.index,world=globalThis.test7741.world")
 assert(js.includes('globalThis.test7741.world')&&js.includes(pack+resources))
 globalThis.test7741={index,world:Buffer.concat(blocks)}
 files.set(local('check-orchard'),js+'\n'+read(stage+'extra.mjs','utf8'))
 await import(local('check-orchard'))
}finally{hook.deregister();delete globalThis.test7741}
