// Diagnostics only. Use the same fixed local coordinate system as the
// native player. Both layers come from the actual packed triangles.
import {readFileSync as read,writeFileSync as write,existsSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {strict as assert} from 'node:assert'
const dir='output/frontages-study/'
const left=-85,north=-1690,extent=720,scale=4
if(!existsSync(dir+'aerial.jpg')){
 const cache='.cache/frontages/area.jpg'
 if(existsSync(cache)){
   const im=await loadImage(cache)
   assert(im.width===scale*extent&&im.height===scale*extent)
   write(dir+'aerial.jpg',read(cache))
 }else{
   const map=createCanvas(extent*scale,extent*scale),g=map.getContext('2d')
   g.scale(scale,scale)
   const tile=(x,z)=>{
     const lat=(42.39-z/111090)*Math.PI/180
     return [(x/82350-72.515+180)/360*524288,(1-Math.asinh(Math.tan(lat))/Math.PI)/2*524288]
   }
   const [u,v]=tile(left,north),S=360*82350/524288,T=1/(tile(left,north+1)[1]-v)
   const url=JSON.parse(read('.cache/mass-ortho.json')).url
   assert(url.startsWith('https://tiles.arcgis.com/'))
   for(let i=Math.floor(u);i<u+extent/S;i++)for(let j=Math.floor(v);j<v+extent/T;j++){
     const file='.cache/road-survey/'+i+'-'+j+'.jpg'
     if(!existsSync(file))execFileSync('curl',['-fsSL','--max-time','24','--retry','2',url+'/tile/19/'+j+'/'+i,'-o',file])
     g.drawImage(await loadImage(file),(i-u)*S,(j-v)*T,S+.1,T+.1)
   }
   write(dir+'aerial.jpg',map.toBuffer('image/jpeg',94))
 }
}
const source=read('Amherst-Views.html','utf8').split('<script>')[1]
const views=new Function(source.slice(0,source.indexOf('function show('))+';return views')()
const pose=Object.fromEntries(read('scripts/frontage-views.csv','utf8').trim().split('\n').map(s=>{
 const [k,...values]=s.split(',')
 return [k,values.map(Number)]
}))
const cameras=views.filter(row=>row[2].startsWith('frontage-')).map(([label,name,key,info,ref,after,before,id])=>{
 assert(pose[id]&&ref==='Amherst-Streets.html#'+id)
 for(const path of [after,before])assert(existsSync('output/'+path+'/'+id+'.png'))
 return {label,name,info,id,after,before,pose:pose[id]}
})
const {previous,drive,installed}=JSON.parse(read(dir+'player.json'))
assert(cameras.length===31&&installed)
const data={cameras,previous,drive}
for(const key of ['old','now']){
 const polys=JSON.parse(read(dir+key+'.json'))
 data[key]=polys.map(q=>q.map(([x,z])=>[Math.round(100*(x-left))/100,Math.round(100*(z-north))/100]))
}
write(dir+'map.js','window.neighborhood='+JSON.stringify(data)+';\n')
console.log(cameras.length,'cameras',data.old.length,data.now.length,'surfaces')
