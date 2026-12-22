// Run from project root. Never overwrite a resource in place.
import {strollWalkBytes} from './walk.mjs'
import {stoneBytes} from './stone.mjs'
import {extrasBytes} from './extras.mjs'
import {vergeBytes} from './verge.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const {bytes,summary}=vergeBytes()
console.log(summary)
for(const [key,buf] of [['Walk',strollWalkBytes()],['Stone',stoneBytes()],['Verge',bytes],['Extras',extrasBytes()]]){
 const out='Unity/Assets/Resources/Stroll'+key+'.bytes'
 if(process.argv[2]==='--create'||(process.argv[2]==='--create-verge'&&key==='Verge')||
    (process.argv[2]==='--create-extras'&&key==='Extras'))
   writeFileSync(out,buf,{flag:'wx'})
 assert(readFileSync(out).equals(buf),key+' differs')
 console.log(out,buf.length,createHash('sha256').update(buf).digest('hex'))
}
