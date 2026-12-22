// Assemble 1:1 regions from the exact Metal captures used by check-street.
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import assert from 'node:assert/strict'
const dir=process.argv[2]
assert(/^output\/stroll-[a-z-]+$/.test(dir))
mkdirSync(dir)
const panels=[
 ['sidewalk','Outside 175','paving','lane-paving-@-north',[181,653,970,427],'porchlight-release','Porchlight'],
 ['curb','At the driveway','seam','stroll-five-@',[1066,416,840,400],'stroll-release','Stroll trial'],
 ['drain','At the storm drain','inlet','inlet-east-@',[509,239,910,530],'stroll-release','Stroll trial']
]
for(const [slug,title,area,file,[x,y,w,h],old,label] of panels){
 const W=2*w+88,H=2*h+278,board=createCanvas(W,H),g=board.getContext('2d')
 g.fillStyle='#112420';g.fillRect(0,0,W,H)
 g.fillStyle='#fffbee';g.font='bold 46px "Helvetica Neue", sans-serif'
 g.fillText(title,36,69)
 g.textAlign='right';g.font='29px "Helvetica Neue", sans-serif'
 g.fillStyle='#d2dbcc';g.fillText('Cherry Lane    /    20 cm across the boundary',W-36,65)
 for(let r=0;r<2;r++)for(let c=0;c<2;c++){
  const root='output/'+(r?'stroll-fix':old)+'-'+area,side=c?'out':'in'
  const build=r?'Streetside':label.replace(' trial','')
  assert(readFileSync(root+'/game.log','utf8').includes('Amherst '+build+'.app/Contents/Resources/Data/Managed'))
  const img=await loadImage(readFileSync(root+'/'+file.replace('@',side)+'.png'))
  assert.equal(img.width,1920);assert.equal(img.height,1080)
  const l=36+c*(w+16),t=161+r*(h+76)
  g.textAlign='left';g.fillStyle=r?'#96e2ca':'#ffcb93'
  g.font='bold 31px "Helvetica Neue", sans-serif';g.fillText(r?'Streetside':label,l,t-17)
  g.textAlign='right';g.fillStyle='#f1f3ec';g.font='28px "Helvetica Neue", sans-serif'
  g.fillText(c?'After switch':'Before switch',l+w,t-17)
  g.drawImage(img,x,y,w,h,l,t,w,h)
  const ref=createCanvas(w,h).getContext('2d')
  ref.drawImage(img,-x,-y)
  assert(Buffer.from(ref.getImageData(0,0,w,h).data).equals(Buffer.from(g.getImageData(l,t,w,h).data)))
 }
 writeFileSync(dir+'/'+slug+'.png',board.toBuffer('image/png'),{flag:'wx'})
}
