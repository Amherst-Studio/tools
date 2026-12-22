import {Model} from '../../../../src/models.js'
import {home10089,solids10089} from './home10089.mjs'
import {home10114,solids10114} from './home10114.mjs'
import record from './replaces.json' with {type:'json'}

function omit(rows,field){
 const remove=new Set()
 for(const item of record.sites){
   const match=rows.filter(r=>JSON.stringify(r)===JSON.stringify(item[field]))
   if(match.length!==1)throw Error('Review '+record.cell+' '+item.building+' '+field+' found '+match.length)
   remove.add(match[0])
 }
 if(remove.size!==3)throw Error('Expected three unique shells at Harvard Avenue')
 return rows.filter(r=>!remove.has(r))
}
export const replaceBoxes=rows=>omit(rows,'box').concat(solids10089(),solids10114())
export const keepOtherKits=rows=>omit(rows,'kit')
export const homes=()=>[home10089(new Model()),home10114(new Model())]
export function installHomes(meta){
 meta[0]=keepOtherKits(meta[0])
 meta[1]=replaceBoxes(meta[1])
 return homes()
}
