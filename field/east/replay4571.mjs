// Reconstruct only the one original contiguous owner, no output files.
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const src=p=>import(pathToFileURL(resolve(process.argv[2]||'.',p)))
const {Model}=await src('src/models.js')
const {landing,boards}=await src('scripts/orchard-decks.mjs')
const {gardenStrip,postBox,border,stamp}=await src('scripts/door-yard.mjs')
const {houseMesh}=await src('scripts/hillside.mjs')
const {weatherApron}=await src('scripts/loop-weathering.mjs')
const {loopSites}=await src('scripts/loop-sites.mjs')
const site=loopSites.get('705.4,-1016.6')
if(site?.townStructure!==4571)throw Error('4571 registration')
const m=new Model(),plants=[],lots={floors:[],rails:[],stairs:[],trees:[],walls:[]}
const deck=landing(site),count=()=>m.pos.length/9
houseMesh(m,site,plants,{postBox,border,landing:deck})
const house=count()
boards(m,site,deck,lots,stamp)
const boardsEnd=count()
gardenStrip(m,site,plants)
const fringe=count()
weatherApron(m,site.drive)
const data={solids:site.rects,plants,lots,ranges:[m.eastShellEnd,house,boardsEnd,fringe,count()]}
process.stdout.write(JSON.stringify(data)+'\n')
for(const a of [m.pos,m.col])process.stdout.write(Buffer.from(new Float32Array(a).buffer))
