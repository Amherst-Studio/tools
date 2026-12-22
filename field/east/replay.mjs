import {Model} from '../../../.source-versions/ridgewalk-release-01/src/models.js'
import {landing,boards} from '../../../.source-versions/ridgewalk-release-01/scripts/orchard-decks.mjs'
import {pathBorders,gardenStrip,postBox,border,stamp} from '../../../.source-versions/ridgewalk-release-01/scripts/door-yard.mjs'
import {houseMesh} from '../../../.source-versions/ridgewalk-release-01/scripts/hillside.mjs'
import {weatherApron} from '../../../.source-versions/ridgewalk-release-01/scripts/loop-weathering.mjs'
import {loopSites} from '../../../.source-versions/ridgewalk-release-01/scripts/loop-sites.mjs'
import fs from 'node:fs'
import crypto from 'node:crypto'
const p='.source-versions/ridgewalk-release-01/Unity/Assets/Resources/',m=new Model(),plantings=[],lots={floors:[],rails:[],stairs:[],trees:[],walls:[]}
const src=fs.readFileSync(p+'Cherry.bytes')
const site=loopSites.get('705.4,-1016.6')
const check=name=>{
const f=m.pos.length/9
const buf=x=>Buffer.from(new Float32Array(x).buffer)
const pos=buf(m.pos),col=buf(m.col)
const start=src.indexOf(pos)
const c=src.indexOf(col)
console.log(name,{faces:f,start,col:c,plants:plantings.length,exact:src.subarray(76,76+pos.length).equals(pos)&&src.subarray(76+263803*36,76+263803*36+col.length).equals(col),sha:crypto.createHash('sha256').update(pos).update(col).digest('hex')})
}
const deck=landing(site)
houseMesh(m,site,plantings,{postBox,border,landing:deck});check('house')
boards(m,site,deck,lots,stamp);check('deck')
gardenStrip(m,site,plantings);check('garden')
weatherApron(m,site.drive);check('apron')
console.log('plantings',plantings.map(x=>x.slice(0,4)))
console.log('deck',lots.floors.length,lots.rails.length,lots.stairs.length)
