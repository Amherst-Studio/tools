// Diagnostic overlay. Read the player's final paint packet and project each
// game triangle directly to the MassGIS slippy tile frame. No manual nudges.
import {corridor} from './chestnut-sites.mjs'
import fs from 'node:fs'
import {inflateSync} from 'node:zlib'
import {createCanvas} from '@napi-rs/canvas'
import rules from '../Unity/Assets/Resources/RoadRules.json' with {type:'json'}
import mill from '../Unity/Assets/Resources/MillSurvey.json' with {type:'json'}
const packed=fs.readFileSync('Unity/Assets/StreamingAssets/Amherst/paint.bin')
export function drawMarkings(name,x,z,col,row,out='output/road-reference/'){
 const canvas=createCanvas(1024,1024),g=canvas.getContext('2d')
 g.scale(2,2)
 const project=(e,s)=>{
   const lat=(42.39-s/111090)*Math.PI/180
   return [256*((e/82350-72.515+180)/360*524288-col),256*((1-Math.asinh(Math.tan(lat))/Math.PI)/2*524288-row)]
 }
 const groups=[[],[]]
 if(name==='state'||name==='mill'){
    g.lineJoin='round';g.lineCap='round'
    for(let [path,color,sw] of [[mill.mill280487388,'#78ceff',3],[mill.dam154388264,'#ffb86f',4],
         [mill.beach545329497,'#f6dfae',3],[mill.lester154417094,'#f6dfae',3]]){
        g.beginPath()
        for(const v of path)g.lineTo(...project(...v))
        g.strokeStyle='#152737';g.lineWidth=sw+2;g.stroke()
        g.strokeStyle=color;g.lineWidth=sw;g.stroke()
    }
 }
 // Draw exactly the surfaces that the Mac player's pedestrian height
 // lookup receives. No reference image is baked into this transparent layer.
 if(corridor.some(q=>q[0]===name)||['strong','eastman'].includes(name)){
    const base='Unity/Assets/StreamingAssets/Amherst/'
    const index=JSON.parse(fs.readFileSync(base+'index.bin'))
    const world=fs.readFileSync(base+'world.bin')
    for(const [key,[at,n]] of Object.entries(index)){
    const [i,j]=key.split(',').map(Number)
    if(Math.abs(i*144+72-x)>210||Math.abs(j*144+72-z)>210)continue
    const tile=inflateSync(world.subarray(at,at+n))
    const body=tile.subarray(4+tile.readUInt32LE(0)+288*288*4)
    const offset=body.length/2
    g.fillStyle='#f9c360';g.globalAlpha=.72;g.beginPath()
    for(let k=0;k<offset;k+=36){
      if(![-6,-17,-18,-28].includes(body.readFloatLE(k+offset)))continue
      for(let m=k;m<k+36;m+=12){
        const p=project(body.readFloatLE(m),body.readFloatLE(m+8))
        if(m===k)g.moveTo(...p);else g.lineTo(...p)
      }
      g.closePath()
    }
    g.fill();g.globalAlpha=1
    }
 }
 for(let [i,j,offset,length] of rules.index){
   if(Math.abs(i*144+72-x)>166||Math.abs(j*144+72-z)>166)continue
   for(let k=offset;k<offset+length;k+=13){
      if(packed[k]>1)continue
      const verts=[]
      for(let v=k+1;v<k+13;v+=4)verts.push(project(i*144+packed.readUInt16LE(v)/400-4,j*144+packed.readUInt16LE(v+2)/400-4))
      groups[packed[k]].push(verts)
   }
 }
 for(let i=0;i<2;i++){
   g.fillStyle=g.strokeStyle=i?'#ffca32':'#34f8ff';g.lineWidth=.77
   g.beginPath()
   for(let [a,b,c] of groups[i]){
     g.moveTo(...a);g.lineTo(...b);g.lineTo(...c);g.closePath()
   }
   g.fill();g.stroke()
 }
 for(let [e,s,u,v,,type,,,,,offset,,span] of rules.bars){
   let [a,b]=project(e+u*offset-v*span,s+v*offset+u*span)
   if(a<0||b<0||a>512||b>512)continue
   g.strokeStyle='#102122';g.lineWidth=1.5;g.fillStyle=type===3?'#ceff9a':'#ff7974'
   g.beginPath();g.arc(a,b,5,0,Math.PI*2);g.fill();g.stroke()
 }
 fs.writeFileSync(out+name+'-paint.png',canvas.toBuffer('image/png'))
}
