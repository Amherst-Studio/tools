// Complete frames, paired by replay distance or by the same camera CSV.
import {createCanvas,loadImage,GlobalFonts} from '@napi-rs/canvas'
import {readFileSync as read,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const final=process.argv[2]||'park-final'
assert(/^[a-z0-9-]+$/.test(final))
const north=final+'-north',south=final+'-south'
const pairs=[
 ['01    Northbound at the crosswalk','park-control-north',north,'drive-78'],
 ['02    Southbound by the pull-off','park-control-south',south,'drive-72'],
 ['03    Entrance and boarding areas','park-homeward',final+'-bays','junction'],
 ['04    Parking along the south walk','park-original-access',final+'-access','parked']
]
const evidence={}
for(const way of ['north','south']){
 const before='output/park-control-'+way+'/',after='output/'+final+'-'+way+'/'
 assert.deepEqual(read(after+'controls.csv'),read(before+'controls.csv'))
 const trace=dir=>{
   const [header,...rows]=read(dir+'replay.csv','utf8').trim().split(/\r?\n/)
   const keys=['east','south','yaw_deg','speed_mps','edge_m'].map(k=>header.split(',').indexOf(k))
   assert(!keys.includes(-1))
   return rows.map(s=>keys.map(k=>s.split(',')[k]))
 }
 const current=trace(after)
 assert.deepEqual(current,trace(before))
 evidence[way]={frames:current.length,matchingControls:true,matchingPath:true}
}
assert(GlobalFonts.registerFromPath('native/barlow800.ttf','Barlow Bold'))
assert(GlobalFonts.registerFromPath('native/barlow600.ttf','Barlow'))
const w=896,h=504,gutter=20,pad=44,width=w*2+2*pad+gutter
const c=createCanvas(width,192+4*(h+64)),g=c.getContext('2d')
g.fillStyle='#132924';g.fillRect(0,0,c.width,c.height)
function label(text,x,y,size,color,bold=false){
 g.fillStyle=color;g.font=size+'px "'+(bold?'Barlow Bold':'Barlow')+'"'
 g.fillText(text,x,y)
}
label('East Pleasant Street',pad,70,56,'#fff7e4',true)
g.textAlign='right'
label('AMHERST    /    VILLAGE PARK',width-pad,65,25,'#afc8bc')
g.textAlign='left'
for(const i of [0,1]){
 const x=pad+i*(w+gutter)
 label(i?'VILLAGE PARK    /    UPDATED':'HOMEWARD    /    EARLIER BUILD',x,126,23,i?'#f9bd80':'#aacab9',true)
 for(const [j,row] of pairs.entries()){
   const [title,,,name]=row,y=193+j*(h+64)
   if(!i)label(title,pad,y-18,25,'#f1f0e6')
   const a=await loadImage('output/'+row[i+1]+'/'+name+'.png')
   assert(a.width===1920&&a.height===1080)
   g.drawImage(a,x,y,w,h)
 }
}
label('Native player captures   /   1920 × 1080   /   Fixed-step replay and matched inspection cameras',pad,c.height-22,21,'#aacab9')
writeFileSync('output/park-report/compare.jpg',c.toBuffer('image/jpeg',94))
writeFileSync('output/park-report/replay-match.json',JSON.stringify(evidence,null,2)+'\n')
console.log(evidence)
