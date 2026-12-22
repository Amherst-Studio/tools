// Read-only. Emit the original and counterfactual raster deltas for the
// geometry checker. Never modify a cell, route or existing file.
import fs from 'node:fs'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {inflateSync} from 'node:zlib'
import {createCanvas} from '@napi-rs/canvas'
import map from '../../scripts/map-native.mjs'
import {geography,random} from '../../src/geo.js'
import {texture} from '../../src/scenery.js'
import {width} from '../../scripts/widths.mjs'
import {finish} from '../../scripts/pavement-finish.mjs'
import mill from '../../Unity/Assets/Resources/MillSurvey.json' with {type:'json'}
import {exitMask} from './exit-mask.mjs'
import {exitCap} from './cap.mjs'

const stage=process.argv.includes('--stage')
const root='Unity/Assets/StreamingAssets/Amherst/'
const previous='.source-versions/courtyard-release-01/'+root
const arg=process.argv.indexOf('--after')
if(arg>=0)assert(!stage&&process.argv.includes('--grove')&&process.argv[arg+1])
const endpoint=arg<0?root:join(process.argv[arg+1],'StreamingAssets/Amherst/')
for(const f of ['routes.bin','walks.bin','grading.bin','survey.bin']){
  if(!stage){
    let reference=endpoint
    if(f==='walks.bin'&&process.argv.includes('--grove')){
      // Validate both legs. The original walks must reach Court Drive unchanged.
      // Its successor can differ only on the surveyed verge beside 3515.
      reference='.source-versions/court-drive-release-01/'+root
      execFileSync(process.execPath,['scripts/exit-court/check-lawn.mjs',...(arg<0?[]:['--after',process.argv[arg+1]])])
    }
    assert(fs.readFileSync(previous+f).equals(fs.readFileSync(reference+f)),f+' changed')
  }
}
function field(folder,key){
 const [start,n,bytes]=JSON.parse(fs.readFileSync(folder+'index.bin'))[key]
 const fd=fs.openSync(folder+'world.bin','r'),page=Buffer.alloc(n)
 try{assert.equal(fs.readSync(fd,page,0,n,start),n)}finally{fs.closeSync(fd)}
 const tile=inflateSync(page),header=4+tile.readUInt32LE()
 assert.equal(tile.length,bytes)
 return tile.subarray(header,header+288*288*4)
}
globalThis.document={createElement:()=>createCanvas(32,32)}
const region=geography(map),target=map.roads[5510]
assert.deepEqual(target,['',-1,[161.7,-406.1,165.9,-435.3,191.7,-433.6]])
function draw(i,j,hide){
 const cell=region.cell(i,j)
 const c=hide?{...cell,roads:new Set([...cell.roads].filter(r=>r!==target))}:cell
 const [canvas,ctx]=texture(c,region,i*144,j*144,random(i*937711+j*32133),288,true,width,mill)
 const data=Buffer.from(ctx.getImageData(0,0,288,288).data)
 finish(c,data)
 canvas.width=canvas.height=1
 return data
}
const probes=[]
for(const [i,j]of [[1,-4],[1,-3],[0,-4],[0,-3]]){
 const key=[i,j].join(),original=field(previous,key),next=Buffer.from(original)
 const undo=exitMask(key,next)
 // Check the 3418 repair separately. Keep the 5510 comparison unchanged.
 const final=Buffer.from(next)
 exitCap(key,final)
 if(!stage)assert(field(root,key).equals(final),'actual field differs at '+key)
 if(arg>=0)assert(field(endpoint,key).equals(final),'Grove field differs at '+key)
 const withConnector=draw(i,j,false),bare=draw(i,j,true)
 let changed=0,affected=0
 for(let n=0;n<next.length;n+=4){
   const same=(a,b)=>a.compare(b,n,n+3,n,n+3)===0
   const delta=!same(original,next)
   assert.equal(original[n+3],next[n+3],'NOAA channel changed')
   if(same(withConnector,bare)){assert(!delta,'outside path');continue}
   assert(same(original,withConnector),'source mismatch on path')
   if(delta){
     assert(same(bare,next),'non-native replacement')
     changed++
   }
   const x=i*144+n/4%288*.5+.25,z=j*144+Math.floor(n/1152)*.5+.25
   probes.push([x,z,delta?1:0,sameGround(bare,n)?1:0])
   affected++
 }
 assert.equal(changed,key==='1,-4'?109:0)
 assert.equal(affected,i===0?0:j===-4?397:432)
 if(undo){
   undo()
   assert(original.equals(next))
 }
}
function sameGround(b,n){return b[n]===146&&b[n+1]===155&&b[n+2]===67}
console.log(JSON.stringify(probes))
