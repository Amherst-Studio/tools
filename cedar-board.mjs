// Comparison made only from native Metal renders. Keep the entire
// viewport, including the background, at the same scale in each pair.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const prefix=process.argv[2]||'cedar-final'
assert(/^[a-z0-9-]+$/.test(prefix))
const rows=[
 ['road','Cherry Lane looking west',true],
 ['bay','The driveway and fence by the bend',true],
 ['deck6015','Garden door, stair and curved wall'],
 ['deck6022','Rear deck facing the pool'],
 ['terrace','The pool in autumn']
]
const w=800,h=450,b=44,d=18,pitch=524
const c=createCanvas(w*2+b*2+d,170+pitch*rows.length+6)
const g=c.getContext('2d')
g.fillStyle='#112326';g.fillRect(0,0,c.width,c.height)
function line(msg,x,y,px,color='#f2f2e9',weight='bold'){
 g.fillStyle=color;g.font=weight+' '+px+'px "Helvetica Neue", sans-serif'
 g.fillText(msg,x,y)
}
line('AMHERST    /    THE LONG WAY HOME',b,49,20,'#efc583')
line('Cherry Lane',b,110,51)
line('Paired views from the Mac game    •    1920 × 1080 originals',c.width-b-639,104,24,'#bed0cf','normal')
for(const [i,name] of ['MAIN STREET    /    PREVIOUS','CEDAR    /    CURRENT'].entries()){
 const x=b+(w+d)*i
 line(name,x,166,21,i?'#9edbc0':'#d0dad9')
 for(const [j,[id,title,street]]of rows.entries()){
    const dir=street?['orchard-base',prefix+'-street'][i]:['orchard-survey',prefix+'-yards'][i]
    const y=188+j*pitch
    const img=await loadImage('output/'+dir+'/'+id+'.png')
    assert(img.width===1920&&img.height===1080)
    g.drawImage(img,x,y,w,h)
    if(!i)line(title,x,y+h+36,24,'#e4eae6','normal')
 }
}
writeFileSync('output/cedar-study/cherry.jpg',c.toBuffer('image/jpeg',95))
