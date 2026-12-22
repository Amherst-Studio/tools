import fs from 'node:fs'
import {junctionCrossings} from './crossings.mjs'
const text=fs.readFileSync('scripts/roads.mjs','utf8')
const code=(a,b)=>text.slice(text.indexOf(a),text.indexOf(b,text.indexOf(a)))
const raw=new Function('fn','"use strict";\n'+code('const plus=','// Mill Street')+'\nfn(graphic);return tiled')
const tiled=raw(junctionCrossings)
if(tiled.size!==2||!tiled.has('3,10')||!tiled.has('3,11'))throw Error('Unexpected page')
if(process.argv.includes('--cell'))process.stdout.write(Buffer.from(tiled.get(process.argv[3])))
else console.log([...tiled].map(([cell,bytes])=>[cell,bytes.length/13]))
