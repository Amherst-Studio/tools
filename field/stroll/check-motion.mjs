// Motion review of native Stroll frames, independent of the video encode.
// Only the six explicit first/third-person camera cuts are exempt. Measures
// global brightness and broad changes, not subpixel shimmer or game speed.
import {readFileSync as read} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const [prefix]=process.argv.slice(2)
assert(prefix,'Supply the captures prefix')
const dir=prefix+'-film',csv='stroll-walk.csv'
const raw=read(join(dir,csv))
assert(raw.equals(read(join(prefix+'-walk',csv))),'Movement control differs')
const [header,...lines]=raw.toString().trim().split(/\r?\n/)
const keys=header.split(',')
const frames=lines.map(s=>Object.fromEntries(s.split(',').map((v,i)=>[keys[i],v])))
assert.equal(frames.length,990)
assert.match(read(join(dir,'run.txt'),'utf8'),/AMHERST Stroll walk passed samples=990 shots=18 movie=990 cuts=6/)
const cuts=frames.flatMap((r,i)=>i>0&&r.first!==frames[i-1].first?[i]:[])
assert.deepEqual(cuts,[80,101,438,459,901,922])
const bytes=execFileSync('ffmpeg',['-nostdin','-v','error','-xerror','-threads','1','-filter_threads','1','-lowres','3','-framerate','30','-start_number','0','-i',join(dir,'frames','%04d.jpg'),'-vf','scale=160:90:flags=area,format=gray','-fps_mode','passthrough','-threads','1','-f','rawvideo','pipe:1'],{maxBuffer:16*1024*1024})
const n=160*90
assert.equal(bytes.length,n*frames.length)
const rows=[]
for(let i=1;i<frames.length;i++){
 if(cuts.includes(i))continue
 let sum=0,offset=0,lighter=0,darker=0
 // Exclude peripheral UI by measuring 90% width and 80% height.
 for(let y=9;y<81;y++)for(let x=8;x<152;x++){
    const p=n*i+y*160+x,d=bytes[p]-bytes[p-n]
    sum+=Math.abs(d);offset+=d;lighter+=d>20;darker+=d< -20
 }
 const samples=144*72
 const a=frames[i-1],b=frames[i]
 const move=Math.hypot(b.eyeEast-a.eyeEast,b.eyeSouth-a.eyeSouth,b.eyeY-a.eyeY)
 rows.push({i,mean:sum/samples,shift:Math.abs(offset)/samples,coherent:Math.max(lighter,darker)/samples,move})
}
const summary=q=>Object.fromEntries(['mean','shift','coherent','move'].map(k=>{
 const {i,[k]:max}=q.reduce((r,s)=>s[k]>r[k]?s:r)
 return [k,{frame:i,max:+max.toFixed(4)}]
}))
const lips=[371,532,764,850]
console.log({frames:frames.length,comparisons:rows.length,cuts,all:summary(rows),atAprons:summary(rows.filter(r=>lips.some(t=>Math.abs(t-r.i)<5)))})
for(const r of rows){
 assert(r.mean<30&&r.shift<15&&r.coherent<.4,'Review possible flash or unplanned cut '+JSON.stringify(r))
 assert(r.move<.42,'Review camera snap '+JSON.stringify(r))
}

