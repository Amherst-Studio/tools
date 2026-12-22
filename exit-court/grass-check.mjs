// Run from the repository root with native 3515.csv output directories.
// Daylight and registered angles only. Diagnostic, not proof of intersections.
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import assert from 'node:assert/strict'
const W=1920,H=1080,source=await import('node:crypto')
const rows=readFileSync('scripts/exit-court/3515.csv')
assert.equal(source.createHash('sha256').update(rows).digest('hex'),'559eeb2c31df86b5617e54bb0baf85814eb611837d9fe0714cb16f2be711463f')
const canvas=createCanvas(W,H).getContext('2d'),summary=[]
const configs=[
 ['exit-pad',[1018,750,1058,813],[944,750,984,813],110],
 ['deck-3828',[1060,891,1099,953],[994,891,1033,953],29]
]
for(const dir of process.argv.slice(2)){
 const log=readFileSync(join(dir,'game.log'),'utf8')
 for(const [id,area,nearby,level]of configs){
  const row=rows.toString().split('\n').find(r=>r.startsWith(id+',')),[X,Z,,,L,F]=row.split(',').slice(1).map(Number)
  const lens=log.split('\n').find(r=>r.startsWith('AMHERST Exit lens '+id+' '))
  const [,x,z,f]=lens.match(/ x=([-\.\d]+) z=([-\.\d]+).* fov=([\.\d]+) obstacles=\d+ clear=1/)
  assert(L<2&&Math.abs(X-x)<.0001&&Math.abs(Z-z)<.0001&&Math.abs(F-f)<.0001,id)
  const img=await loadImage(join(dir,id+'.png'))
  assert(img.width===W&&img.height===H)
  canvas.drawImage(img,0,0)
  function count([l,t,r,b]){
   const data=canvas.getImageData(l,t,r-l,b-t).data
   let dark=0,minimum=255,total=0
   for(let i=0;i<data.length;i+=4){
    const y=(54*data[i]+183*data[i+1]+19*data[i+2])>>8
    minimum=Math.min(minimum,y);total+=y
    if(y<level)dark++
   }
   return {dark,minimum,mean:+(4*total/data.length).toFixed(2)}
  }
  summary.push({dir,id,level,area,suspect:count(area),nearby:count(nearby)})
 }
}
assert(summary.length>0,'Point at a main capture with instrumented lenses')
console.log(JSON.stringify(summary,null,2))
