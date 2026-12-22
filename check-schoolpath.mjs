// Read the packed game data separately from the road mesh and sign generators.
import assert from 'node:assert/strict'
import {inflateSync} from 'node:zlib'
import {inside} from '../src/geo.js'
import {assemblies} from './schoolpath.mjs'
import {checkBank} from './field/crossing/clearance.mjs'
import driveway from './field/posts.json' with {type:'json'}
export function checkSchoolPath({rules,index,world,onWalk,paint}){
 const cells=new Map(),faces=new Map(),packed=new Map()
 function tile(key){
   if(cells.has(key))return cells.get(key)
   const [p,n]=index[key],raw=inflateSync(world.subarray(p,p+n))
   const base=raw.readUInt32LE()+4,ground=raw.subarray(base,base+4*288**2)
   const mesh=raw.subarray(base+ground.length),half=mesh.length/2
   for(let i=0;i<half;i+=36)if(mesh.readFloatLE(i+half)===-29){
     const x=mesh.readFloatLE(i),z=mesh.readFloatLE(i+8)
     const a=assemblies.find(([u,v])=>Math.hypot(x-u,z-v)<.09)
     assert(a,'Unregistered sign '+[x,z])
     faces.set(a,(faces.get(a)||0)+1)
   }
   cells.set(key,ground);packed.set(key,mesh)
   return ground
 }
 function road(x,z){
   const i=Math.floor(x/144),j=Math.floor(z/144)
   const r=tile([i,j].join()),k=4*(Math.floor(2*(x-144*i))+288*Math.floor(2*(z-144*j)))
   return r[k]===89&&r[k+1]===86&&r[k+2]===101
 }
 assert.equal(assemblies.length,15)
 for(const a of assemblies){
    const [x,z,,,kind]=a
    assert(!road(x,z),'School sign post on road '+[x,z])
    if(driveway.posts.some(p=>x===p.point[0]&&z===p.point[1])){
       const clearance=checkBank(packed.get('0,2'),x,z)
       assert(onWalk(x,z)&&clearance.walk<.74+Math.SQRT1_2*.5,'Driveway vegetation exclusion')
    }else assert(!onWalk(x,z),'School sign post on walk '+[x,z])
    assert.equal(faces.get(a),kind==='school'?(x<0&&a[5]==='left'?18:9):4,'Missing sign face '+[x,z])
 }
 const stripes=[],letters=[]
 for(const [i,j,off,length] of rules.index){
   if((i!==0&&i!==-2)||j!==1)continue
   for(let k=off;k<off+length;k+=13){
     const t=[]
     for(let v=k+1;v<k+13;v+=4)
       t.push(i*144+paint.readUInt16LE(v)/400-4,j*144+paint.readUInt16LE(v+2)/400-4)
     if(t[0]>38&&t[0]<57)stripes.push([paint[k],t])
     if(paint[k]===0&&t[0]<-150&&t[0]>-170)letters.push(t)
   }
 }
 const line=(x,z,color)=>stripes.some(([id,t])=>id===color&&inside(x,z,t))
 // Verify a point on each letter in order, from the driver's side.
 // Use a negative sample in the bowl of the D to reject solid patches.
 for(const [cx,z,sign,ped] of [[-156.742,156,1,true],[-158.916,175,1,false],
                                [-166.910,243,-1,true],[-164.844,225,-1,false]]){
   const dz=sign*.9935,dx=-sign*.114
   const mark=(offset,y)=>letters.some(t=>inside(cx-dz*(1.76+offset)+y*dx,z+dx*(1.76+offset)+y*dz,t))
   for(const x of ped?[-.8365,-.2015,.4335]:[-.9525,-.3175,.3175,.751])
      assert(mark(x,0),'Pavement letter '+[cx,z,x])
   if(ped)assert(!mark(.635,0))
 }
 let sections=0
 for(let z=216.25;z<273;z+=.5){
    const x=49.9-(z-203.3)*5.8/82.3+.33*Math.min(1,Math.max(0,(263-z)/38))
    let width=0
    for(let i=68;i<116;i++){
      const u=(i+.5)/2
      if(road(u,z)){
         width+=.5
         assert(Math.abs(u-x)<4.85,'Outside roadway '+[u,z])
      }
    }
    assert(Math.abs(width-9.144)<.5,'Pavement width '+[z,width])
    for(let d of [-1,1]){
       assert(line(x+3.05*d,z,0),'White stripe '+[z,d])
       assert(line(x+.125*d,z,1),'Yellow stripe '+[z,d])
    }
    sections++
 }
 assert.equal(rules.bars.filter(b=>b[9]===-16&&b[8]===809).length,1)
 console.log('Wildwood',faces.size,'clear signposts and',sections,'paved cross sections with paired cycle and center lines.')
}
