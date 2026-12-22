// Comparison made only from native Metal renders. Keep the entire
// viewport, including the background, at the same scale in each pair.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const now=process.argv[2]||'main-final'
const rows=[['slope','Uphill from Churchill Street'],['hill','Parking and crossings east of Town Hall'],['turn','Westbound approach to Pleasant Street'],['signal','Left turn lane and the Amherst Center bank']]
const w=800,h=450,b=44,d=18,pitch=524
const c=createCanvas(w*2+b*2+d,170+pitch*rows.length+6)
const g=c.getContext('2d')
g.fillStyle='#112326';g.fillRect(0,0,c.width,c.height)
function line(msg,x,y,px,color='#f2f2e9',weight='bold'){
 g.fillStyle=color;g.font=weight+' '+px+'px "Helvetica Neue", sans-serif'
 g.fillText(msg,x,y)
}
line('AMHERST    /    THE LONG WAY HOME',b,49,20,'#efc583')
line('Main Street',b,110,51)
line('Paired views from the Mac game    •    1920 × 1080 originals',c.width-b-639,104,24,'#bed0cf','normal')
for(const [i,[dir,name]] of [['main-before','ARCADE    /    PREVIOUS'],[now,'MAIN STREET    /    CURRENT']].entries()){
 const x=b+(w+d)*i
 line(name,x,166,21,i?'#9edbc0':'#d0dad9')
 for(const [j,[id,title]]of rows.entries()){
    const y=188+j*pitch
    const img=await loadImage('output/'+dir+'/'+id+'.png')
    assert(img.width===1920&&img.height===1080)
    g.drawImage(img,x,y,w,h)
    if(!i)line(title,x,y+h+36,24,'#e4eae6','normal')
 }
}
writeFileSync('output/main-study/streets.jpg',c.toBuffer('image/jpeg',95))
