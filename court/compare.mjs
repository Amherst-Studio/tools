// Whole frames at matched camera positions. No cropping or retouching.
import {loadImage,createCanvas,GlobalFonts} from '@napi-rs/canvas'
import {writeFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const release=process.argv[2]||'court-take2'
assert(/^[a-z0-9-]+$/.test(release))
const folder='output/court-report'
mkdirSync(folder,{recursive:true})
for(const [name,weight] of [['Barlow',600],['Barlow Bold',800]])
 assert(GlobalFonts.registerFromPath('native/barlow'+weight+'.ttf',name))
const pairs=[
 ['01   From the road','detail','detail','lane'],
 ['02   Front entrances','front','','east'],
 ['03   Rear stairs','steps','extra','landing-3857'],
 ['04   The five roof sections','front','','roof']
]
const w=960,h=540,p=42,gutter=18,W=2*w+2*p+gutter
const c=createCanvas(W,178+pairs.length*(h+60)),g=c.getContext('2d')
g.fillStyle='#122822';g.fillRect(0,0,c.width,c.height)
function caption(text,x,y,size,color='#efece0',bold=false){
 g.fillStyle=color;g.font=size+'px "'+(bold?'Barlow Bold':'Barlow')+'"'
 g.fillText(text,x,y)
}
caption('497 East Pleasant Street',p,65,56,'#fff7e4',true)
g.textAlign='right';caption('VILLAGE PARK     /     AMHERST, MA',W-p,61,26,'#afc8bc')
g.textAlign='left'
caption('PREVIOUS RELEASE',p,114,24,'#b6ccc2',true)
caption('COURTYARD',p+w+gutter,114,24,'#f9bd80',true)
for(const [i,[title,tag,old,name]]of pairs.entries()){
 const y=168+i*(h+60)
 caption(title,p,y-16,25)
 for(const [col,key] of ['court-original'+(old?'-'+old:''),release+'-'+tag].entries()){
   const frame=await loadImage('output/'+key+'/'+name+'.png')
   assert(frame.width===1920&&frame.height===1080)
   g.drawImage(frame,p+col*(w+gutter),y,w,h)
 }
}
caption('Native Mac player   /   Same cameras at 1920 × 1080   /   Window placement and finishes are estimated.',p,c.height-19,22,'#bdd4c7')
writeFileSync(folder+'/compare.jpg',c.toBuffer('image/jpeg',95))
