// Reduce the real window telemetry for a small, file:// capable road
// inspector. Each pose is an actual update, retaining stops and headings.
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import {strict as assert} from 'node:assert'
const key=process.argv[2]??'market-ride'
assert(/^[a-z0-9-]+$/.test(key))
const dir='output/'+key+'/'
const run=read(dir+'run.txt','utf8')
assert(run.includes('AMHERST driving to Amherst Books')&&run.includes('window ride passed 1920x1080'))
const [header,...csv]=read(dir+'trip.csv','utf8').trim().split(/\r?\n/)
const fields=header.split(','),yaw=fields.indexOf('yaw_deg'),velocity=fields.indexOf('speed_mps'),clock=fields.indexOf('wall')
assert(Math.min(yaw,velocity,clock)>1)
let times=0,previous,distance=0,minimum=Infinity,entry,exits=0,slow=0,count=0
const frames=[]
for(const [index,row] of csv.entries()){
 const r=row.split(',').map(Number),[x,z]=r
 if(!previous&&(x< -407||x> -395||z<1546||z>1549))continue
 const ms=previous?r[clock]:0
 assert(x>-433&&x< -355&&z>1545&&z<1624&&ms>=0)
 times+=ms
 if(previous)distance+=Math.hypot(x-previous[0],z-previous[1])
 if(!entry&&z>1563.34)entry=times
 if(entry&&!exits){
   minimum=Math.min(minimum,r[velocity])
   if(x> -386.69)exits=times
 }
 if(ms>1000/30)slow++
 const pt=[+times.toFixed(2),x,z,+r[yaw].toFixed(2),+r[velocity].toFixed(2)]
 if(!frames.length||times-frames.at(-1)[0]>=38)frames.push(pt)
 previous=pt.slice(1,3)
 count++
 if(index===csv.length-1&&pt[0]>frames.at(-1)[0])frames.push(pt)
}
assert(distance>70&&distance<96&&entry&&exits>entry&&frames.at(-1)[4]===0)
assert(frames.flat().every(Number.isFinite))
assert(frames[0][0]===0&&frames.every((p,i)=>i===0||p[0]>frames[i-1][0]))
assert(minimum>.1,'Review stop between the two crossings')
const info={source:key,updates:count,elapsed_s:+(times*.001).toFixed(2),distance_m:+distance.toFixed(2),
     updates_above_33ms:slow,enter_ms:Math.round(entry),exit_ms:Math.round(exits),minimum_in_junction_mps:minimum,
     time_ms:'Update time since entering the map. The crossing interval runs from the south edge of the first crossing to the west edge of the second.'}
console.log(info)
write(dir+'junction.json',JSON.stringify(info,null,2)+'\n')
write('output/market-study/trace.js','window.pleasantTrace='+JSON.stringify({...info,frames})+'\n')
