import {createCanvas,GlobalFonts} from '@napi-rs/canvas'
import fs from 'node:fs'
import {inflateSync} from 'node:zlib'
const folder='Unity/Assets/Resources/'
GlobalFonts.registerFromPath(folder+'barlow800.ttf','Valley Signs')
const world=fs.readFileSync('native/data/world.bin')
const names=new Set(['AMHERST','175'])
for(const [pos,size] of Object.values(JSON.parse(fs.readFileSync('native/data/index.bin')))){
    const raw=inflateSync(world.subarray(pos,pos+size))
    const signs=JSON.parse(raw.subarray(4,4+raw.readUInt32LE(0)))[2]
    for(const [name] of signs)names.add(name)
}
for(const [name,t] of JSON.parse(fs.readFileSync('src/map.json')).roads)if(t>0&&name)names.add(name)
const cols=16,d=4096,w=d/cols,h=64
if(names.size>1024)throw Error('Sign count '+names.size)
const tex=createCanvas(d,d),g=tex.getContext('2d'),index={}
g.font='800 40px "Valley Signs"';g.textBaseline='middle';g.textAlign='center'
let i=0
for(const name of names){
 const plate=name==='AMHERST',school=name.includes('REGIONAL')
 const x=i%cols*w,y=Math.floor(i/cols)*h
 g.fillStyle=plate?'#f2ebd6':school?'#773141':name==='175'?'#20313a':'#195141'
 g.fillRect(x,y,w,h);g.fillStyle=g.strokeStyle=plate?'#972a27':'#fff9e9'
 g.lineWidth=2;g.strokeRect(x+6,y+4,w-12,h-8)
 g.save();g.translate(x+w*.5,y+h*.5-1)
 if(plate||name==='175')g.scale(1,1)
 g.fillText(name,0,0,plate||name==='175'?224:w-19);g.restore()
 index[name]=i++
}
fs.writeFileSync(folder+'streetSigns.png',tex.toBuffer('image/png'))
fs.writeFileSync(folder+'streetSignsIndex.json',JSON.stringify(index))
console.log(names.size,'signs')
