// Same two camera positions and lens per site in both native builds.
// Thumbnails use the whole frame. Only the label strip is drawn here.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import assert from 'node:assert/strict'
const now=process.argv[2]||'belfry-verified',dest='output/belfry-study/'
const report=JSON.parse(read('output/'+now+'/differences.json'))
const labels=new Map([
 ['north','Town Hall from the north'],['front','Town Hall from the west'],
 ['main','Main Street near North Whitney Street'],['south','Looking northeast toward the clock'],
 ['east','Looking west toward Town Hall'],['common','Downtown near Boltwood Walk']
])
const paper='#f8f4e8',teal='#97ddc4',ochre='#fac180',muted='#bbcfc7'
const margin=49,w=608,h=342,gap=15,step=425
const c=createCanvas(2*margin+3*w+2*gap,194+labels.size*step+94),g=c.getContext('2d')
g.fillStyle='#102220';g.fillRect(0,0,c.width,c.height)
const label=(s,x,y,px,color,weight=false,limit=c.width-margin)=>{
 g.font=(weight?'bold ':'')+px+'px "Helvetica Neue", Arial, sans-serif'
 g.fillStyle=color
 assert(x+g.measureText(s).width<=limit,s)
 g.fillText(s,x,y)
}
label('THE LONG WAY HOME       /       AMHERST, MASSACHUSETTS',margin,49,20,ochre,true)
label('Town Hall and the streets',margin,117,56,paper,true)
label('Each pair moves the camera 8 cm across a loading boundary.',942,110,27,muted)
const cols=[['before','far','Previous   /   Before loading',ochre],['after','far','Belfry   /   Before loading',teal],['after','near','Belfry   /   After loading',paper]]
for(const [j,[,,title,color]] of cols.entries()){
 const x=margin+(w+gap)*j
 label(title,x,175,27,color,true,x+w)
}
let y=196
for(const [key,title] of labels){
 const row=report.find(r=>r.cut===key)
 for(const [j,[state,dir]] of cols.entries()){
   const shot=await loadImage('output/'+row[state].name+'/'+key+'-'+dir+'.png')
   assert(shot.width===1920&&shot.height===1080)
   g.drawImage(shot,margin+(w+gap)*j,y,w,h)
 }
 label(title,margin,y+h+39,26,paper,true)
 label('Pixels with a large change',margin+w+gap,y+h+39,23,muted)
 label(row.before.percent.toFixed(2)+'%     →',margin+2*(w+gap),y+h+39,25,ochre,true)
 label(row.after.percent.toFixed(2)+'%',margin+2*(w+gap)+179,y+h+39,25,teal,true)
 y+=step
}
label('Native 1920 × 1080 game views. At 640 × 360, the mean absolute change in RGB must exceed 16 of 255 to count.',margin,y+8,24,muted)
label('The percentages compare each build with itself before and after loading. They include any changes in foliage, lighting and camera position.',margin,y+46,24,muted)
write(dest+'streets.jpg',c.toBuffer('image/jpeg',96))
