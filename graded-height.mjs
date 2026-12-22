import {readFileSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {terrain} from './terrain.mjs'
const source=process.env.AMHERST_GRADE_INPUT||'Unity/Assets/StreamingAssets/Amherst/grading.bin'
const data=readFileSync(source),grades=new Map()
for(let at=0;at<data.length;at+=4612)grades.set(data.readUInt32LE(at),new Int16Array(data.buffer,data.byteOffset+at+4,2304))
function baseVertex(u,v){
 const patch=grades.get((u/48|0)+(v/48|0)*256)
 return terrain(u*3-10800,v*3-9300)+(patch?.[u%48+(v%48)*48]||0)*.001
}
function interpolate(x,z,vertex){
 let u=(x+10800)/3,v=(z+9300)/3,a=Math.floor(u),b=Math.floor(v)
 u-=a;v-=b
 return u+v<=1?vertex(a,b)*(1-u-v)+vertex(a+1,b)*u+vertex(a,b+1)*v:
  vertex(a+1,b+1)*(u+v-1)+vertex(a+1,b)*(1-v)+vertex(a,b+1)*(1-u)
}

// Bridges and vertical curves start from the independently reproducible
// base. Draped scenery and driveways must use the final collision mesh.
export function baseHeight(x,z){return interpolate(x,z,baseVertex)}
let surface
function finalVertex(u,v){return surface.get(u+11000*v)??baseVertex(u,v)}
export function height(x,z){
 if(!surface){
   const {vertices}=JSON.parse(readFileSync(join(dirname(source),'overpasses.bin')))
   surface=new Map()
   for(let j=0;j<vertices.length;j+=2){
     const k=vertices[j],y=terrain(k%11000*3-10800,Math.floor(k/11000)*3-9300)
     // WorldData stores a signed millimetre offset from the survey.
     surface.set(k,y+Math.round(vertices[j+1]-y*1000)*.001)
   }
 }
 return interpolate(x,z,finalVertex)
}
