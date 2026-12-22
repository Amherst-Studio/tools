// Compare the two original Village Park approach replays with the signed
// release. Timing varies in offscreen tests, so compare trajectory only.
// Inspection frames are reported separately from deterministic input data.
import {readFileSync as read,readdirSync,writeFileSync as write} from 'node:fs'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import assert from 'node:assert/strict'
const prefix=process.argv[2]||'court-take2'
assert(/^[a-z0-9-]+$/.test(prefix))
const previous='output/park-final-',current='output/'+prefix+'-'
const report={previous,current,replays:{},sets:{}}
function trajectory(folder){
 const [head,...rows]=read(folder+'/replay.csv','utf8').trim().split(/\r?\n/)
 const fields=['east','south','yaw_deg','speed_mps','edge_m']
 const columns=fields.map(k=>head.split(',').indexOf(k))
 assert(!columns.includes(-1))
 return rows.map(line=>columns.map(j=>line.split(',')[j]))
}
for(const id of ['north','south']){
 assert.deepEqual(read(current+id+'/controls.csv'),read(previous+id+'/controls.csv'))
 const trace=trajectory(current+id)
 assert.deepEqual(trace,trajectory(previous+id))
 report.replays[id]={updates:trace.length,identicalControls:true,identicalTrajectory:true}
}
const canvas=createCanvas(480,270),g=canvas.getContext('2d')
async function sample(path){
 const frame=await loadImage(path)
 assert.equal(frame.width,1920)
 assert.equal(frame.height,1080)
 g.drawImage(frame,0,0,480,270)
 return g.getImageData(0,0,480,270).data
}
for(const key of process.argv.slice(3).length?process.argv.slice(3):['175','loop','street','houses','school','main','walk','north','south']){
 const paths=root=>readdirSync(root+key).filter(p=>p.endsWith('.png')).sort()
 const files=paths(previous)
 assert(files.length>0)
 assert.deepEqual(files,paths(current))
 const rows=[]
 for(const name of files){
   const a=await sample(previous+key+'/'+name),b=await sample(current+key+'/'+name)
   let sum=0,large=0
   for(let i=0;i<a.length;i+=4){
     const error=(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]))/3
     sum+=error
     if(error>24)large++
   }
   rows.push({name,meanRgbError255:+(sum*4/a.length).toFixed(4),fractionOver24:+(large*4/a.length).toFixed(6)})
 }
 rows.sort((a,b)=>b.meanRgbError255-a.meanRgbError255)
 report.sets[key]=rows
 console.log(key,rows.length,rows[0].name,rows[0].meanRgbError255,rows[0].fractionOver24)
}
const name=process.argv.length>3?'sample':'continuity'
write('output/court-report/'+name+'.json',JSON.stringify(report,null,2)+'\n')
