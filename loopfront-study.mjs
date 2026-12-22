// Both plan views use the same aerial, projection, crop and scale.
// Read archived geometry so this comparison survives later changes to the gallery.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {readFileSync,writeFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
const dir='output/loopfront-study/'
const results=JSON.parse(readFileSync(dir+'player.json'))
assert(results.player && results.previous)
const aerial=await loadImage('output/road-reference/green.png')
const board=createCanvas(1780,1320),ctx=board.getContext('2d')
const ink='#112d2e',dark='#0b2426',muted='#496464',mint='#ccf49e'
function rect(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
function label(t,x,y,size,color=ink,weight=400){
 ctx.font=weight+' '+size+'px Helvetica Neue, Arial, sans-serif'
 assert(ctx.measureText(t).width+x < board.width-20,t)
 ctx.fillStyle=color
 ctx.fillText(t,x,y)
}
function percent(v){return (v*100).toFixed(1)+'%'}
rect(0,0,1780,1320,'#faf8f0')
label('AMHERST     /     THE LONG WAY HOME',54,54,20,muted,700)
label('Cherry Lane',50,129,65,ink,700)
label('Nine driveways around the island',54,174,28,muted)
for(const [i,color,name] of [[0,'#ffc158','Driveways'],[1,'#c0ffa0','Houses'],[2,'#6af1fb','Road'],[3,'#ff8cbf','Front walks']]){
 const x=860+i*221
 rect(x,132,24,24,color)
 label(name,x+37,154,25)
}
for (const [i,file,title,stats] of [[0,'.cache/loopfront/source/green-player.png','Earlier build',results.previous],[1,'output/road-reference/green-player.png','Cherry Lane build',results.drive]]){
 const x=54+i*850
 const layer=await loadImage(file)
 assert(layer.width===1090 && layer.height===1090 && aerial.width===layer.width)
 ctx.drawImage(aerial,0,62,1090,990,x,212,822,747)
 rect(x,212,822,747,'#10252937')
 ctx.drawImage(layer,0,62,1090,990,x,212,822,747)
 rect(x,959,822,139,dark)
 label(title,x+30,1012,33,'white',700)
 label('Driveway overlap with the town plan',x+30,1063,24,'#d7e0d8')
 label(percent(stats.iou),x+593,1050,58,i?mint:'white',700)
}
label('Overlap counts both missing and extra pavement. The comparison uses the same 2009 plan that guided the new driveway shapes.',54,1161,25,ink,500)
label('The 2025 aerial shows the setting. Garage doors, front steps and landscaping are estimates.',54,1205,24,muted)
label('Town of Amherst 2009 landbase    /    MassGIS 2025 aerial imagery    /    © OpenStreetMap contributors, ODbL',54,1270,21,muted,500)
writeFileSync(dir+'comparison.png', board.toBuffer('image/png'))
