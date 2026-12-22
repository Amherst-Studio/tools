// Comparison sheet of complete player captures at identical camera positions.
// Never composite, recolor or retouch the rendered scene.
import {createCanvas,loadImage,GlobalFonts} from '@napi-rs/canvas'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
assert(GlobalFonts.registerFromPath('native/barlow800.ttf','Barlow Bold'))
assert(GlobalFonts.registerFromPath('native/barlow600.ttf','Barlow'))
const w=864,h=486,margin=46,offset=20
const canvas=createCanvas(w*2+2*margin+offset,3*h+253)
const ctx=canvas.getContext('2d')
ctx.fillStyle='#122523'
ctx.fillRect(0,0,canvas.width,canvas.height)
function label(text,x,y,size,bold,color){
 ctx.fillStyle=color
 ctx.font=size+'px "'+(bold?'Barlow Bold':'Barlow')+'"'
 ctx.fillText(text,x,y)
}
label('175 Cherry Lane',margin,66,54,true,'#fff6dd')
label('AMHERST     /     MASSACHUSETTS',margin+422,63,21,false,'#a8c2ad')
ctx.textAlign='right'
label('PLAYER CAPTURES    •    1920 × 1080',canvas.width-margin,62,21,false,'#a8c2ad')
ctx.textAlign='left'
for(const i of [0,1]){
 const x=margin+i*(w+offset)
 label(i?'HOMEWARD    /    REVISED':'PAVEMENT    /    PREVIOUS',x,118,23,true,i?'#ffb679':'#a8c2ad')
 for(const [j,base,shot] of [[0,'pavement-175','driver'],[1,'pavement-175','roof'],[2,'pavement-sill','sash-roof']]){
    const source=await loadImage('output/'+(i?(process.argv[2]||'homeward-final-175'):base)+'/'+shot+'.png')
    assert.equal(source.width,1920)
    assert.equal(source.height,1080)
    ctx.drawImage(source,x,135+j*(h+offset),w,h)
 }
}
label('The garage follows the town driveway survey and lidar. The upper window position is an estimate.',margin,canvas.height-31,25,false,'#fff6dd')
writeFileSync('output/homeward-report/compare.jpg',canvas.toBuffer('image/jpeg',95))
