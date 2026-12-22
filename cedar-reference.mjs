// Map only. Inspect the native player packets at the ortho's projected
// coordinates. No photography goes into the game.
import {readFileSync as read,writeFileSync as write,existsSync as exists,mkdirSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {inflateSync} from 'node:zlib'
import {createCanvas,loadImage} from '@napi-rs/canvas'
const url=JSON.parse(read('.cache/mass-ortho.json')).url
const proj=(x,z)=>[(x/82350-72.515+180)/360*524288,(1-Math.asinh(Math.tan((42.39-z/111090)*Math.PI/180))/Math.PI)/2*524288]
const root='output/cedar-study/'
mkdirSync(root,{recursive:true})
for(const [name,x,z,m,n]of [['emily',389,-1185,90,81]]){
 const k=14,w=k*m,h=k*n,[u,v]=proj(x,z),sx=k*360*82350/524288,sy=k/(proj(x,z+1)[1]-v)
 const c=createCanvas(w,2*h+35),g=c.getContext('2d')
 g.fillStyle='#173234';g.fillRect(0,0,w,h*2+35)
 for(let i=Math.floor(u);i<=Math.floor(u+w/sx);i++)
 for(let j=Math.floor(v);j<=Math.floor(v+h/sy);j++){
   const file='.cache/road-survey/'+i+'-'+j+'.jpg'
   if(!exists(file)&&process.argv.includes('--fetch')){
     if(!url.startsWith('https://tiles.arcgis.com/'))throw Error('Provider')
     execFileSync('curl',['-fsSL','--max-time','25',url+'/tile/19/'+j+'/'+i,'-o',file])
   }
   if(!exists(file))throw Error('Missing '+file)
   const img=await loadImage(file)
   for(const r of [0,h]){g.save();g.beginPath();g.rect(0,r,w,h);g.clip();g.drawImage(img,(i-u)*sx,r+(j-v)*sy,sx+.32,sy+.32);g.restore()}
 }

 const files='Unity/Assets/StreamingAssets/Amherst/'
 const world=read(files+'world.bin'),tiles=JSON.parse(read(files+'index.bin'))
 function outline(a,color){
   g.beginPath()
   for(const [u,v] of a)g.lineTo((u-x)*k,h+(v-z)*k)
   g.closePath();g.lineWidth=3;g.strokeStyle=color;g.stroke()
 }
 for(const [id,kind,a] of JSON.parse(read(root+'emily-sources.json'))){
   outline(a,kind==='OUTBLDG'?'#ffb543':kind==='BLDG'?'#fff3bc':'#e4c1ae')
 }
 for(const tile of ['2,-8','3,-8','2,-9','3,-9']){
   const [p,n]=tiles[tile],raw=inflateSync(world.subarray(p,p+n))
   const boxes=JSON.parse(raw.subarray(4,4+raw.readUInt32LE()))[1]
   for(const [cx,cz,width,depth,yaw] of boxes){
     if(cx<x||cx>x+m||cz<z+10||cz>z+n||width*depth<3)continue
     const cs=Math.cos(yaw)*.5,sn=Math.sin(yaw)*.5
     outline([[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[cx+a*cs*width-b*sn*depth,cz+a*sn*width+b*cs*depth]),'#29f1d2')
   }
 }
 g.fillStyle='white';g.font='18px Arial'
 g.fillText('MassGIS 2025    /    Town of Amherst 2009 in cream, outbuildings in orange    /    Game colliders in green',16,h*2+24)
 write(root+name+'.jpg',c.toBuffer('image/jpeg',95))
}
