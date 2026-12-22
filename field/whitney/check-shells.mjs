// node scripts/field/whitney/check-shells.mjs output/whitney-final
// The same test must reject output/whitney-trial (three overlapping houses).
// These six fixed areas cover the old siding, roof and entry. Compare the
// Strong controls before accepting new geometry, even when cameras match.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {readFileSync as read} from 'node:fs'
import {createCanvas,loadImage} from '@napi-rs/canvas'
const [prefix,...rest]=process.argv.slice(2)
assert(prefix&&!prefix.startsWith('-')&&!rest.length,'Supply a single capture prefix')
// Require the independent 19 camera IDs and source hashes, seven unchanged
// registration windows and native build records before measuring change.
const tool=fileURLToPath(new URL('compare-homes.mjs',import.meta.url))
const audit=JSON.parse(execFileSync(process.execPath,[tool,'--inspect',prefix],{encoding:'utf8'}))
assert(audit.views===19&&audit.registered===7&&audit.maxMAE<8&&audit.app!=='Amherst Strong')
const W=1920,H=1080,ctx=createCanvas(W,H).getContext('2d')
const pick={
 'whitney-south-side':['homes',21398,[760,85,1770,788]],
 'whitney-south-roof':['homes',21398,[530,600,900,816]],
 'whitney-north-side':['homes',21387,[328,45,1445,995]],
 'whitney-north-hip':['roofs',21387,[615,323,1232,588]],
 'whitney-2913':['lots',21388,[844,185,1230,583]],
 'whitney-6315':['lots',21388,[269,149,650,575]],
}
async function capture(prefix,id){
 const path=prefix+'-'+pick[id][0]+'/'+id+'.png',img=await loadImage(read(path))
 if(img.width!==W||img.height!==H)throw new Error('Unexpected resolution '+path)
 ctx.drawImage(img,0,0)
 return ctx.getImageData(0,0,W,H).data
}
const samples=[]
for(const [id,[,legacy,[x1,y1,x2,y2]]] of Object.entries(pick)){
 const old=await capture('output/whitney-before',id),now=await capture(prefix,id)
 let count=0,same=0,total=0
 for(let y=y1;y<y2;y++)for(let x=x1;x<x2;x++){
  const p=(x+y*W)*4
  let peak=0
  for(let j=0;j<3;j++){
    const d=Math.abs(now[p+j]-old[p+j])
    if(d>peak)peak=d
    total+=d
  }
  if(peak<=6)same++
  count++
 }
 // At least half the pixels must move by more than six byte levels
 // on a channel and the mean RGB change must reach twelve levels.
 // The known bad trial preserves 82.18% to 100% of pixels in each area.
 const mean=total/(3*count),fraction=same/count,ok=fraction<.5&&mean>=12
 samples.push({legacy,id,area:[x1,y1,x2,y2],mean:+mean.toFixed(3),withinSix:+fraction.toFixed(5),ok})
}
const failed=samples.filter(s=>!s.ok)
const stale=[...new Set(failed.map(s=>s.legacy))]
console.log(JSON.stringify({app:audit.app,registered:audit.registered,samples,stale},null,2))
assert(!failed.length,'Legacy shell still visible or expected change missing at '+stale.join(', ')+'. Inspect '+failed.map(s=>s.id).join(', '))

