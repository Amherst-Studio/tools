// Native 16:9 pairs from the same cameras. No retouching or cropping.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {writeFileSync as write,readFileSync as read} from 'node:fs'
import assert from 'node:assert/strict'
const downtown=process.argv.includes('--amity')
const stats=JSON.parse(read(downtown?'output/amity-range-after/differences.json':'output/houseline-v3/differences.json'))
const shots=downtown?[
 ['south','Jones Library','Look at the line of windows on the far side of Amity Street.'],
 ['east','From the east','The roof terraces keep their shape behind Main Street.'],
 ['west','From the west','Town Hall still changes when the full model loads.'],
 ['north','From the north','The storefronts stay in place. Sidewalk detail arrives later.']
]:[
 ['east','Near Clifton Avenue','Follow the row of dormers and windows between the trees.'],
 ['south','Near Sunrise Avenue','The road continues up the hill before the next block loads.'],
 ['west','Near McClellan Street','Watch the tree cover at the far end of the street.']
]
const w=848,h=477,pad=54,gap=20,top=210,row=h+108
const sheet=createCanvas(2*w+2*pad+gap,top+row*shots.length+42),g=sheet.getContext('2d')
const ochre='#ffce86',green='#8bdab8',paper='#fff8e9',muted='#bed1c4'
g.fillStyle='#0c201e';g.fillRect(0,0,sheet.width,sheet.height)
function type(s,x,y,size,color=paper,heavy=false,end=sheet.width-pad){
 g.font=(heavy?'bold ':'')+size+'px "Helvetica Neue", Arial, sans-serif'
 assert(g.measureText(s).width+x<=end,s)
 g.fillStyle=color;g.fillText(s,x,y)
}
type('THE LONG WAY HOME       /       AMHERST, MASSACHUSETTS',pad,47,18,ochre,true)
type(downtown?'Downtown from a distance':'Across the rooftops',pad,115,54,paper,true)
type('1920 × 1080 game captures    /    Same positions and lenses',sheet.width-723,110,23,muted)
type(downtown?'Rooflines    /    Earlier':'Wayside    /    Earlier',pad,top-23,27,muted,true)
type(downtown?'Amity Street    /    Updated':'Rooflines    /    Updated',pad+w+gap,top-23,27,green,true)
for(const [i,[cut,name,description]] of shots.entries()){
 const y=top+row*i
 for(const [j,key] of ['before','after'].entries()){
   const frame=stats.find(r=>r.cut===cut)[key]
   const img=await loadImage('output/'+frame.name+'/'+cut+'-far.png')
   assert(img.width===1920&&img.height===1080)
   g.drawImage(img,pad+j*(w+gap),y,w,h)
 }
 type(name,pad,y+h+39,24,ochre,true,390);type(description,394,y+h+39,23)
 const pair=stats.find(r=>r.cut===cut)
 type(pair.before.percent.toFixed(2)+'%   →   '+pair.after.percent.toFixed(2)+'%',sheet.width-(downtown?350:285),y+h+39,24,green,true)
}
type(downtown?'Percent of pixels changing by over 16 levels on average across RGB channels during an 8 cm move. Measured at 640 × 360. Lower is steadier.':'Percentages show the share of pixels that changed sharply when moving the camera 8 cm in each build. See Amherst-Rooflines.html for both positions.',pad,sheet.height-31,19,muted)
write(downtown?'output/amity-study/downtown.jpg':'output/houseline-study/compare.jpg',sheet.toBuffer('image/jpeg',96))
