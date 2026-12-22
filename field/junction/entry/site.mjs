// Owners and order are shared with the inactive 3,11 silhouette.
import {Model} from '../../../../src/models.js'
import {home9460,solids9460} from './home9460.mjs'
import {home9465,solids9465} from './home9465.mjs'
import record from './replaces.json' with {type:'json'}

function omit(rows,field){
 const remove=new Set()
 for(const item of record.sites){
   const match=rows.filter(row=>JSON.stringify(row)===JSON.stringify(item[field]))
   if(match.length!==1)throw Error('Review '+record.cell+' '+item.building+' '+field+' found '+match.length)
   remove.add(match[0])
 }
 if(remove.size!==2)throw Error('Expected two unique shells on South Whitney')
 return rows.filter(row=>!remove.has(row))
}
export function junctionBoxes(rows){
 const additions=[...solids9460(),...solids9465()]
 if(additions.length!==2||additions.some(row=>row.length!==6||!Array.isArray(row[5])||row[5].length<6||row[5].length%2))
   throw Error('Review South Whitney collision outlines')
 return omit(rows,'box').concat(additions)
}
export const junctionKits=rows=>omit(rows,'kit')
export function junctionHomes(){
 const east=new Model(),west=new Model()
 home9460(east)
 home9465(west)
 return [east,west]
}
export function installJunctionHomes(meta){
 const kits=junctionKits(meta[0]),boxes=junctionBoxes(meta[1]),models=junctionHomes()
 meta[0]=kits
 meta[1]=boxes
 return models
}
