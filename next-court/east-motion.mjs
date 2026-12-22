// Read a completed East Court walk, without rendering or encoding anything.
// Usage: nice -n 17 node scripts/next-court/east-motion.mjs east-final-east
// Check the listed frames manually to distinguish cuts, material and camera jumps.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
const [folder='east-final-east']=process.argv.slice(2)
assert(/^[\w-]+$/.test(folder))
const root='output/'+folder
const log=readFileSync(root+'/run.txt','utf8')
const reported=log.match(/AMHERST East walk camera ticks=(\d+) shortestArm=([.\d]+) peakMotion=([.\d]+)/)
assert(reported&&+reported[1]===422,'Missing 422-tick walkthrough')
assert(log.includes('504 frames offscreen fixed 30 Hz'))
const width=192,height=108,n=width*height,movie=root+'/walk.mp4'
const info=JSON.parse(execFileSync('ffprobe',['-v','error','-select_streams','v:0','-show_entries','stream=width,height,nb_frames,avg_frame_rate','-of','json',movie])).streams[0]
assert(info.width===1920&&info.height===1080&&info.avg_frame_rate==='30/1'&&+info.nb_frames===504,'Check film format')
const frames=execFileSync('ffmpeg',['-v','error','-threads','1','-filter_threads','1','-i',movie,'-vf','scale='+width+':'+height+':flags=area','-pix_fmt','gray','-f','rawvideo','pipe:1'],{maxBuffer:n*505})
assert.equal(frames.length,n*504)
const series=[]
for(let f=1;f<=503;f++){
 let drift=0,absolute=0,pos=0,neg=0
 for(let j=n*f;j<n*(f+1);j++){
  const d=frames[j]-frames[j-n]
  drift+=d
  absolute+=Math.abs(d)
  if(d>80)pos++
  if(d< -80)neg++
 }
 series.push({frame:f,meanLumaDelta:+Math.abs(drift/n).toFixed(4),meanAbsPixelDelta:+(absolute/n).toFixed(4),sameSign80Percent:+(100*Math.max(pos,neg)/n).toFixed(4)})
}
const stats=(min,max)=>{
 const selected=series.filter(({frame})=>frame>=min&&frame<=max)
 const result={}
 for(const k of ['meanLumaDelta','meanAbsPixelDelta','sameSign80Percent']){
  const rows=selected.toSorted((a,b)=>b[k]-a[k])
  result[k]={peak:rows[0][k],frame:rows[0].frame,p95:rows[Math.floor(rows.length*.05)][k],median:rows[Math.floor(rows.length*.5)][k]}
 }
 return result
}
console.log(JSON.stringify({folder,info,method:'192x108 grayscale frame changes. Delta in levels on a scale of 0 to 255. Frame 43 switches from the car to walking. Final turn and approach are the scripted test gaze. This fixed 30 Hz capture does not measure actual frame rate.',camera:{ticks:+reported[1],shortestArmM:+reported[2],peakMotionM:+reported[3]},exit:series[42],walkAndIdle:stats(44,503),turn:stats(383,464),postWalk:stats(465,503)},null,2))
