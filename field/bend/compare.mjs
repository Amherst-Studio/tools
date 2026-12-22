// Paste matching unscaled native crops. All typography stays outside the captures.
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import assert from 'node:assert/strict'
const W=880,H=558,pad=42,gap=20
const canvas=createCanvas(2*(W+pad)+gap,2*H+300)
const g=canvas.getContext('2d')
const ink='#18221f',paper='#f6f5ef',faint='#486259'
g.fillStyle=paper
g.fillRect(0,0,canvas.width,canvas.height)
function label(value,x,y,size,weight='normal',color=ink){
 g.fillStyle=color
 g.font=weight+' '+size+'px Helvetica Neue, Helvetica, Arial, sans-serif'
 g.fillText(value,x,y)
}
label('CHERRY LANE     /     AMHERST, MA',pad,48,21,'bold',faint)
label('Where the walk meets the bend',pad,107,48,'bold')
label('Matched crops from the Mac player     ·     Diagnostic cameras     ·     1 pixel = 1 pixel',canvas.width-913,103,23,'normal',faint)
for(const [i,[prefix,build]]of [['stroll-fix','Streetside'],['bend-release','Bend']].entries()){
 const x=pad+i*(W+gap)
 label((i?'After   /   ':'Before   /   ')+build,x,164,29,'bold')
 for(const [j,[mode,id]]of [['binder','binder-throat-ridge'],['throat','stroll-throat-out']].entries()){
  const dir='output/'+prefix+'-'+mode
  const file=dir+'/'+id+'.png'
  const run=read(dir+'/game.log','utf8')
  assert(run.includes('/Amherst '+build+'.app/Contents/Resources/Data/Managed')&&run.includes('Metal 1920x1080 offscreen=True'))
  const shot=await loadImage(read(file))
  assert.deepEqual([shot.width,shot.height],[1920,1080])
  const y=188+j*(H+gap)
  g.drawImage(shot,568,306,W,H,x,y,W,H)
  const src=createCanvas(W,H).getContext('2d')
  src.drawImage(shot,-568,-306)
  assert.deepEqual(g.getImageData(x,y,W,H).data,src.getImageData(0,0,W,H).data)
 }
}
label('Top    The pavement changes at the terrain boundary.       Bottom    The driveway crosses a second boundary where nearby meshes retire.',pad,canvas.height-36,24,'normal',faint)
write(process.argv[2]||'output/bend-study/compare.png',canvas.toBuffer('image/png'),{flag:'wx'})
