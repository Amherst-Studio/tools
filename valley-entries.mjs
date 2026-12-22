// Ask the same facade builder used in the game where the bottom steps
// are. This pass needs only the driveway outlines and garage sills.
import {homeAt} from './house-sites.mjs'
import {houseMesh} from './hillside.mjs'
import {Model} from '../src/models.js'
import {writeFileSync} from 'node:fs'
const stairs={}
for(const h of homeAt.values())if(!h.northern){
 const {entry}=houseMesh(new Model(),{...h,resolveEntrance:true},[])
 if(!Number.isFinite(entry.depth))throw Error('No front steps at '+h.id)
 stairs[h.id]={step:entry.step,foot:entry.base,side:entry.side}
}
writeFileSync('.cache/frontages/entries.json',JSON.stringify(stairs))
