// Rectify the MassGIS 2025 ortho reference into metric station/offset.
// The local diagnostic stays out of the build. Positive offsets are on the right.
import raw from '../src/map.json' with {type:'json'}
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs'
import {promisify} from 'node:util'
import {execFile} from 'node:child_process'
import {loadImage,createCanvas} from '@napi-rs/canvas'
const run=promisify(execFile),dir='.cache/schoolway/'
mkdirSync(dir,{recursive:true})
const [name,,p]=raw.roads.filter(r=>r[1]>=0)[857]
if(name!=='Chestnut Street'||p.length!==48)throw Error('Check source')
const d=[0]
for(let i=2;i<p.length;i+=2)d.push(d.at(-1)+Math.hypot(p[i]-p[i-2],p[i+1]-p[i-1]))
const xy=s=>{
 let i=d.findIndex(v=>v>=s);i=i===-1?d.length-1:Math.max(1,i)
 let t=(s-d[i-1])/(d[i]-d[i-1])
 return [0,1].map(k=>p[i*2+k-2]*(1-t)+p[i*2+k]*t)
}
mkdirSync('.cache/road-survey/',{recursive:true})
if(!existsSync('.cache/mass-ortho.json'))await run('curl',['-fsSL','--max-time','35','--retry','2',
 'https://www.arcgis.com/sharing/rest/content/items/a3bbd504c80746ac9aedc7b5ca4e0d00?f=json','-o','.cache/mass-ortho.json'])
const url=JSON.parse(readFileSync('.cache/mass-ortho.json')).url
if(!url.startsWith('https://tiles.arcgis.com/'))throw Error('Review tile service')
const tiles=new Map(),jobs=[]
const pixel=(x,z)=>[(x/82350+107.485)/360*2**27,(1-Math.asinh(Math.tan((42.39-z/111090)*Math.PI/180))/Math.PI)*2**26]
const W=4220,H=181,grid=[],data=Buffer.alloc(W*H*3)
for(let i=0;i<W;i++){
 const s=i/5,[x,z]=xy(s),[a,b]=xy(s-5),[c,e]=xy(s+5),l=Math.hypot(c-a,e-b)
 const nx=(b-e)/l,nz=(c-a)/l
 grid.push([x,z,nx,nz])
 for(let j=-18;j<=18;j+=.5){
  const [u,v]=pixel(x+j*nx,z+j*nz),X=Math.floor(u/256),Y=Math.floor(v/256),k=X+'-'+Y
  if(!tiles.has(k)){jobs.push([X,Y,k]);tiles.set(k,null)}
 }
}
await Promise.all(Array.from({length:4},async()=>{
 while(jobs.length){
  const [X,Y,k]=jobs.pop(),path='.cache/road-survey/'+k+'.jpg'
  if(!existsSync(path))await run('curl',['-fsSL','--max-time','35','--retry','2',url+'/tile/19/'+Y+'/'+X,'-o',path])
  const g=createCanvas(256,256).getContext('2d')
  g.drawImage(await loadImage(path),0,0);tiles.set(k,g.getImageData(0,0,256,256).data)
 }
}))
for(const [i,[x,z,nx,nz]]of grid.entries())for(let j=0;j<H;j++){
 const a=(j-90)/5,[u,v]=pixel(x+a*nx,z+a*nz),k=Math.floor(u/256)+'-'+Math.floor(v/256)
 const rgba=tiles.get(k),o=4*((v&255)*256+(u&255))
 for(let c=0;c<3;c++)data[(j*W+i)*3+c]=rgba[o+c]
}
writeFileSync(dir+'strip.rgb',data)
writeFileSync(dir+'grid.json',JSON.stringify({p,d,grid,W,H}))
const a=createCanvas(1060,830),g=a.getContext('2d')
for(let i=0;i<4;i++){
 const f=g.createImageData(1055,H)
 for(let y=0;y<H;y++)for(let x=0;x<1055;x++){
  const j=(y*W+x+i*1055)*3,o=(y*1055+x)*4
  f.data.set(data.subarray(j,j+3),o);f.data[o+3]=255
 }
 const top=i*208;g.putImageData(f,0,top)
 g.fillStyle='#182838';g.fillRect(0,top+H,1060,27)
 g.fillStyle='#e0efed';g.font='12px Helvetica'
 for(let x=0;x<1055;x++)if((i*1055+x)%100===0){
  g.fillText((i*1055+x)/5+'',x+1,top+H+17)
  g.fillRect(x,top+H-33,1,36);g.fillRect(x-1,top+89,3,3)
 }
}
writeFileSync(dir+'reference.jpg',a.toBuffer('image/jpeg',96))
console.log(name,d.at(-1),tiles.size,'tiles')
