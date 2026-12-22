// Exercise the proposed 4591 site in memory. No live source, collision,
// editor assets or release data change when running this study.
import {registerHooks} from 'node:module'
import {createHash} from 'node:crypto'
import {readFileSync as read} from 'node:fs'
import assert from 'node:assert/strict'
const patch=read(new URL('grain.patch',import.meta.url),'utf8')
const expected={
 'loop-sites.mjs':'399586e4594a20eaadacb5f591545a34323c1e0a823b657713c8623b71ca60ab',
 'door-yard.mjs':'6d8d0721d8af1c9e123e9b5abb0b643a22250ba1c5d58186c580936adeb4bf3a'
}
const files=new Map()
for(const chunk of patch.split('--- a/scripts/').slice(1)){
 const [id,,...lines]=chunk.trimEnd().split('\n')
 const url=new URL('../../'+id,import.meta.url)
 let text=read(url,'utf8')
 assert.equal(createHash('sha256').update(text).digest('hex'),expected[id])
 for(const group of lines.join('\n').split(/^@@[^\n]*\n/m).slice(1)){
    const list=group.trimEnd().split('\n')
    const side=exclude=>list.filter(t=>!t.startsWith(exclude)).map(t=>t.slice(1)).join('\n')
    const before=side('+')
    assert(before&&text.split(before).length===2,'Unique input hunk for '+id)
    text=text.replace(before,()=>side('-'))
 }
 if(id==='loop-sites.mjs'){
   const line=" const h=plot({...record,id:80+i,loop:true,hip:record.x===616.1})"
   assert(text.includes(line))
   text="import {record as bend,solids4591} from './field/bend/house.mjs'\n"+text.replace(line,`
 const owner=record.record==='117164_906002'
 const h=plot({...record,...(owner?{townStructure:4591,yaw:bend.yaw}:{}),id:80+i,loop:true,hip:record.x===616.1})
 if(owner)h.rects=solids4591()`)
 }
 files.set(url.href,text)
}
assert.equal(files.size,2)
const hooks=registerHooks({load(url,context,nextLoad){
 if(files.has(url))return {shortCircuit:true,format:'module',source:files.get(url)}
 return nextLoad(url,context)
}})
try{
 const task=process.argv[2]||'entry'
 assert(['grain','entry','hedge'].includes(task))
 await import('./check-'+task+'.mjs')
 const {loopSites}=await import('../../loop-sites.mjs')
 const target=loopSites.get('723.7,-1126.1')
 assert.equal(target.rects[0][5].length,44)
 assert.equal(target.rects.length,4)
}finally{hooks.deregister()}
