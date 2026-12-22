import {route} from './schoolpath-plan.mjs'
import {mkdirSync,writeFileSync} from 'node:fs'
const out='output/farmroad-study/'
mkdirSync(out,{recursive:true})
writeFileSync(out+'walk.csv',route.map(p=>p.map(v=>v.toFixed(4)).join(',')).join('\n')+'\n')
