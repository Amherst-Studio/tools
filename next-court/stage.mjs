import {writeFileSync}from'node:fs'
import {Model}from'../../src/models.js'
import {shell}from'./3528/shell.mjs'
import {openings}from'./3528/openings.mjs'
import {site3528,siteSolids3528,layout3528}from'./3528/site.mjs'
import {property3528}from'./3528/roof.mjs'
import packet from './3528/packet.json' with{type:'json'}
import {mkdirSync} from 'node:fs'
const out='output/east-report/clearance-3528/',{decks}=layout3528(packet),{collider}=property3528(packet),solids=siteSolids3528(packet)
mkdirSync(out,{recursive:true})
const log={decks,solids,collider}
for(const detail of [true,false]){
 const obj=new Model(),groups=[]
 for(const [name,fn] of [['shell',shell],['openings',openings],['site',site3528]]){
  obj.frame();const start=obj.pos.length/9;fn(obj,packet,detail);groups.push({name,start,end:obj.pos.length/9})
 }
 const level=detail?'near':'far'
 writeFileSync(out+level+'.bin',Buffer.from(new Float32Array([...obj.pos,...obj.col]).buffer));log[level]=groups
}
writeFileSync(out+'stage.json',JSON.stringify(log,null,2)+'\n')
