// Compose paired native player camera captures without retouching.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const [town='maple-final',cast='afterhours-cast']=process.argv.slice(2)
for(const path of [town,cast])assert(/^[a-z0-9-]+$/.test(path))
async function gallery(path,title,subtitle,w,cols,rows){
 const h=w*9/16,b=42,gap=15,pitch=h+72
 const c=createCanvas(cols*(w+gap)-gap+b*2,155+pitch*rows.length+8),g=c.getContext('2d')
 function label(msg,x,y,px,weight=400,color='#e8efea'){
    g.font=weight+' '+px+'px "Helvetica Neue", sans-serif'
    g.fillStyle=color;g.fillText(msg,x,y)
 }
 g.fillStyle='#15242a';g.fillRect(0,0,c.width,c.height)
 label('AMHERST    /    THE LONG WAY HOME',b,45,19,700,'#edc380')
 label(title,b,108,49,600)
 g.textAlign='right';label(subtitle,c.width-b,102,20,400,'#b5c9c5');g.textAlign='left'
 for(const [i,row] of rows.entries())for(const [j,[frame,text]] of row.entries()){
    const img=await loadImage('output/'+frame+'.png')
    assert(img.width===1920&&img.height===1080,frame)
    const x=b+j*(w+gap),y=142+i*pitch
    g.drawImage(img,x,y,w,h);label(text,x,y+h+37,22,500)
 }
 writeFileSync('output/'+path+'.jpg',c.toBuffer('image/jpeg',95))
}
if(town==='daybreak'){
 const scenes=[
    [['cast/detail-foot0','On Cherry Lane'],['cast/detail-foot1','Outside the old house'],['cast/detail-foot2','Ready to drive']],
    [['cast/orbit-coupe','Touring coupe'],['cast/run1','On foot'],['cast/orbit-gt','Valley GT']],
    [['houses/bay','The bend on Cherry Lane'],['school/wild-sign','Wildwood School'],['main/lane361','Main Street']]
 ]
 await gallery('daybreak-study/amherst','The long way home','Daybreak    /    Native Mac captures at 1920 × 1080',592,3,
        scenes.map(row=>row.map(([id,title])=>['daybreak-'+id,title])))
}else{
const match=[['west','Sheerman Lane  /  West driveway'],['circlewalk','Sheerman Lane  /  Solar roof'],['angle','Emily Lane  /  Angled garage'],['high','Cherry Lane  /  Hillside entrance']]
await gallery('maple-study/houses','Four familiar corners','Cedar on the left     •     Afterhours on the right',800,2,
    match.map(([id,caption])=>[['maple-prior/'+id,caption],[town+'/'+id,'']]))
const photos=[
 [['detail-foot0','Wool jacket'],['detail-foot1','Belted coat'],['detail-foot2','Denim jacket']],
 [['orbit-coupe','Touring coupe'],['detail-coupe','Driver view through the windshield'],['orbit-gt','Valley GT']],
 [['follow1','Walking on Cherry Lane'],['run2','Running past the driveway'],['chase-coupe','On the road to Puffer’s Pond']]
]
await gallery('afterhours-study/travelers','Back on Cherry Lane','Mac gameplay    /    1920 × 1080 source frames',576,3,
    photos.map(row=>row.map(([id,title])=>[cast+'/'+id,title])))
}
