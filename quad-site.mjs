// Replace only the exact structures found in the native source pack.
// Preserve the unrelated triangles which share each streaming cell.
import {Model} from '../src/models.js'
import {building} from '../src/scenery.js'
import {random} from '../src/geo.js'
import {terrain,schoolBase} from './terrain.mjs'
import {height} from './graded-height.mjs'
import {names,collegeRow} from './college-row.mjs'
import quad from '../src/quad-ground.json' with {type:'json'}
import map from './map-native.mjs'
import {writeFileSync} from 'node:fs'
const cell=(x,z)=>[Math.floor(x/144),Math.floor(z/144)].join()
const sites=map.buildings.filter(b=>names.includes(b[6])&&b[1]>2000&&b[1]<2250&&b[0]<0&&b[0]>-380)
if(sites.length!==names.length||new Set(sites.map(b=>b[6])).size!==names.length)throw Error('Review quad buildings')
const all=new Map(map.buildings.map(b=>[[b[0],b[1]].join(),b]))
export const quadCells=new Map()
const randomTree=random(53603)
function get(key){
 if(!quadCells.has(key))quadCells.set(key,{trees:[],areas:new Uint8Array(288*288),models:[]})
 return quadCells.get(key)
}
for(const b of sites)get(cell(...b)).models.push(b)
for(const [id,x,z,h]of quad.crowns){
 const r=randomTree,kind=6+Math.floor(r()*15),w=Math.min(1.57,.056*h+.22)*(.83+.24*r())
 get(cell(x,z)).trees.push([kind,x,height(x,z)-.19,z,r()*Math.PI*2,w,1,w,Math.max(5,Math.min(h*.92,24.6))])
}
for(const [z,x,end,id]of quad.runs){
 for(let left=x;left<end;){
   const i=Math.floor(left/288),j=Math.floor(z/288),start=(z-j*288)*288+left-i*288
   const stop=Math.min(end,(i+1)*288)
   get(i+','+j).areas.fill(id+1,start,start+stop-left)
   left=stop
 }
}
const shades=[null,[111,139,67],[145,128,121],[205,181,141],[89,86,101],[114,110,91],[89,86,101]]
export function surface(key,index){return shades[quadCells.get(key)?.areas[index]]}
export function cover(key,pixels){
 const {areas}=quadCells.get(key)
 for(let i=0;i<areas.length;i++)if(areas[i])pixels.set(shades[areas[i]],4*i)
}
export function retain(key,old,boxes){
 if(!quadCells.get(key).models.length)return old
 const pos=[],col=[],half=old.length/2
 let j=0,found=0
 for(const [x,z,,,,p] of boxes){
   if(!p.length)continue
   const entry=all.get([x,z].join())
   const m=new Model()
   building(m,entry,null,terrain,random(1),schoolBase)
   const expected=Buffer.from(Float32Array.from(m.pos).buffer)
   if(!expected.equals(old.subarray(j,j+expected.length)))throw Error('Review source facade at '+[x,z])
   if(!names.includes(entry[6])){
      pos.push(old.subarray(j,j+expected.length));col.push(old.subarray(j+half,j+half+expected.length))
   }else found++
   j+=expected.length
 }
 if(j!==half||found!==quadCells.get(key).models.length)throw Error('Review quadrangle geometry in '+key)
 return Buffer.concat([...pos,...col])
}
export function model(key,m,meta){
 const {trees,models}=quadCells.get(key)
 meta[0].push(...trees)
 for(const b of models)collegeRow(m,b)
 decorate(key,m)
}
export function profile(pack,u32){
 const parts=[u32(sites.length),Buffer.from(Float32Array.from(sites.flatMap(b=>b.slice(0,2))).buffer)]
 let triangles=0
 for(const [key,tile]of quadCells)if(tile.models.length){
    const m=new Model()
    for(const b of tile.models)collegeRow(m,b,true)
    const bytes=pack(m)
    triangles+=bytes.length/72
    parts.push(Buffer.from(Int32Array.from(key.split(',').map(Number)).buffer),u32(bytes.length),bytes)
 }
 console.log('College Row',sites.length,'buildings',quad.crowns.length,'trees',triangles,'distant triangles')
 writeFileSync('Unity/Assets/Resources/CollegeRow.bytes',Buffer.concat(parts))
}

// Campus furnishings. Place them beside the paths, never on the approach.
const fixtures=[]
const grass=(x,z)=>{
 const i=Math.floor(x/144),j=Math.floor(z/144)
 return quadCells.get(i+','+j)?.areas[Math.floor(z*2-j*288)*288+Math.floor(x*2-i*288)]===1
}
const free=(x,z,r)=>grass(x,z)&&!quad.crowns.some(([,u,v])=>Math.hypot(x-u,z-v)<r+1.3)&&
  !fixtures.some(([u,v])=>Math.hypot(x-u,z-v)<r+2)&&
  !sites.some(([u,v,w,d,a])=>Math.abs((x-u)*Math.cos(a)+(z-v)*Math.sin(a))<r+w*.5+.51&&
     Math.abs((z-v)*Math.cos(a)-(x-u)*Math.sin(a))<r+d*.5+.51)
function furniture(u,v,t=0,a=0){
 let best=12,p
 const r=t===0?.41:1.23
 for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++){
   let x=u+i*.51,z=v+j*.51
   if(!free(x,z,r)||i*i+j*j>=best)continue
   if(![-r,r].every(h=>[-r,r].every(k=>grass(x+h,z+k))))continue
   best=i*i+j*j;p=[x,z,t,a]
 }
 if(p)fixtures.push(p)
}
for(let x of [-209.13,-116.5])for(let z of [2075,2101,2128,2150,2171])furniture(x,z)
for(let z of [2060.8,2187])for(let x of [-193,-173,-152,-132])furniture(x,z)
for(let z of [2072,2103,2137,2176,2200])furniture(-222,z)
for(let x of [-346,-325,-304,-282])furniture(x,2074+(x+346)*.49)
for(let [x,z,a] of [[-232,2116,-.8],[-233,2135,-2.3],[-206,2114,-1.6],[-209,2136,-1.6],[-176,2063,0],[-148,2060,0],[-158,2187,3.14],[-122,2112,1.57],[-120,2142,1.57],[-170,2228,0],[-148,2228,0]])furniture(x,z,1,a)
function decorate(key,m){
 const iron='#25302e',pine='#485b2b',wood='#805639'
 for(const [x,z,t,a] of fixtures){
    if(cell(x,z)!==key)continue
    m.frame(x,height(x,z),z,a)
    if(!t){
       for(const [lo,hi,r,R,color]of [[-.21,.06,.26,.26,'#a69e8c'],[.06,.4,.161,.118,iron],[.4,.51,.143,.073,iron],[.48,3.52,.069,.052,iron],[3.52,3.71,.079,.179,iron],[3.71,4.19,.142,.212,'#e2d8b4'],[4.19,4.25,.265,.272,iron],[4.25,4.45,.272,.044,iron],[4.44,4.55,.05,.018,iron]])
         m.rod([0,lo,0],[0,hi,0],r,R,color,8)
       for(let j=0;j<4;j++)m.rod([.144*Math.sin(j*1.57),3.71,.144*Math.cos(j*1.57)],[.216*Math.sin(j*1.57),4.21,.216*Math.cos(j*1.57)],.022,.019,iron,5)
    }else{
       for(let j of [-1,1]){
         for(let k of [-1,1])m.box(j*.72,.154,k*.196,.069,.591,.065,iron)
         m.box(j*.72,.43,0,.098,.085,.64,iron)
         m.box(j*.72,.67,-.24,.065,.49,.06,iron)
         m.box(j*.79,.656,0,.057,.04,.51,iron)
       }
       for(let k=0;k<5;k++){
         m.box(0,.492,.24-k*.109,1.91,.056,.099,wood)
         m.box(0,.589+k*.078,-.204-k*.017,1.91,.06,.059,wood)
       }
    }
 }
 // Memorial Hill. A circular bronze relief on the upper terrace, with
 // low flanking hedges and openings towards the valley.
 if(key==='-2,15'){
    const x=-159.41,z=2244.54,base=height(x,z)+.108
    m.frame(x,base,z)
    function disk(r,h,col){
       const pt=t=>[r*Math.cos(t),h,r*Math.sin(t)]
       for(let j=0;j<64;j++)m.tri([0,h,0],pt((j+1)*Math.PI/32),pt(j*Math.PI/32),col)
    }
    for(const [r,h,color]of [[3.64,.19,'#a49982'],[3.5,.227,'#756551'],[3.32,.23,'#746658'],[2.91,.24,'#827764'],[2.81,.246,'#63594b'],[2.64,.251,'#8c826c']]){
       m.rod([0,-.58,0],[0,h,0],r,r,color,64);disk(r,h,color)
    }
    for(let k=0;k<64;k++){
       const t=k*Math.PI/32
       m.rod([.27*Math.cos(t),.264,.27*Math.sin(t)],[2.56*Math.cos(t),.264,2.56*Math.sin(t)],.017,.031,'#645748',4)
    }
    for(let k of [-1,1])for(let i=0;i<10;i++){
       const u=k*(4.1+i*.667),v=7.08
       m.frame(x+u,height(x+u,z+v),z+v)
       m.box(0,.25,0,.68,.9,.84,pine)
       m.ball(0,.59,0,.58,.39,.66,i%2?'#3e582e':'#476237',true)
    }
 }
 m.frame()
}
