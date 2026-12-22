// Rejoin both halves of PARKING 111 and continue across the sidewalk
// to service drive 471. No change to street centerlines or wheel heights.
import assert from 'node:assert/strict'
import {southExit,eastThroat} from './exit.mjs'
import {bayStrip,drape,parking} from './parking.mjs'
import {aisle} from './aisle.mjs'
import fill from './supplements.json' with {type:'json'}
import lines from './south-paint.json' with {type:'json'}
import extra from './west-gap.json' with {type:'json'}
import {Model} from '../../src/models.js'

const cross=([x,z],[u,v],[a,b])=>(u-x)*(b-z)-(v-z)*(a-x)
function over(floor,poly,m){
 // Project the line onto each finished paving facet. Using the original
 // height field alone would let paint hover over the road-edge taper.
 let painted=0
 for(let k=0;k<floor.pos.length;k+=9){
   if(floor.col[k]!==-32)continue
   const tri=[0,3,6].map(j=>[floor.pos[k+j],floor.pos[k+j+2],floor.pos[k+j+1]])
   let ring=poly
   for(let i=0;i<3&&ring.length>2;i++){
     const edge=p=>cross(tri[i],tri[(i+1)%3],p)
     const r=[]
     for(let j=0;j<ring.length;j++){
       const a=ring[j],b=ring[(j+1)%ring.length],u=edge(a),v=edge(b)
       if(u<=0)r.push(a)
       if(u*v<0)r.push(a.map((n,t)=>n+(b[t]-n)*u/(u-v)))
     }
     ring=r
   }
   if(ring.length<3)continue
   const [a,b,c]=tri,d=cross(a,b,c)
   const point=p=>[p[0],.007+(cross(b,c,p)*a[2]+cross(c,a,p)*b[2]+cross(a,b,p)*c[2])/d,p[1]]
   for(let i=2;i<ring.length;i++){
     const t=[ring[0],ring[i-1],ring[i]],area=cross(...t)
     if(Math.abs(area)<1e-7)continue
     const q=t.map(p=>p.map(Math.fround))
     if(Math.abs(cross(...q))<1e-8)continue
     painted+=Math.abs(area)/2
     if(cross(...q)>0)t.reverse()
     m.tri(...t.map(point),'#c2beb1')
   }
 }
 return painted
}

export function extension(key){
 assert(key==='1,-4'||key==='1,-3')
 const north=key==='1,-4',m=north?eastThroat():southExit()
 const floor=new Model()
 if(north)parking(floor,true)
 for(const feature of [fill.west,fill.east]){
   for(const piece of feature.splitAtMinus432125.filter(v=>v.side===(north?'north':'south'))){
     let area=0
     for(const t of piece.triangles)area+=drape(t,points=>{
       for(const [u,y,z] of points){
         // The survey split rounds the west patch's shared knot to the
         // neighbouring Float32. Match the 111 endpoint on both halves.
         const x=feature===fill.west&&Math.abs(z+432.125)<1e-7&&Math.abs(u-161.13033)<1e-7?161.13034:u
         // drape() applies the northern falloff, clamped to the 3 mm lip
         // everywhere to its south. Mirror 111's 20 cm taper beyond it.
         const rise=north?0:.011*Math.min(1,Math.abs(z+432.125)/.2)
         m.pos.push(x,y+rise,z)
         if(feature===fill.west)m.col.push(-32,(.8*x+.6*z)/4.75,(.8*z-.6*x)/4.75)
         else m.col.push(-19,x/2.5,z/2.5)
       }
     })
     assert(Math.abs(area-piece.area)<1e-5)
   }
 }
 floor.pos.push(...m.pos)
 floor.col.push(...m.col)
 const projected=north?[bayStrip(extra.actual,false)]:
   [...[...lines.west,...lines.east].map(v=>bayStrip(v,false)),...aisle(lines,bayStrip)]
 for(const line of projected){
   const size=Math.abs(line.slice(2).reduce((area,p,j)=>area+cross(line[0],line[j+1],p),0))/2
   const covered=over(floor,line,m)
   assert(Math.abs(covered-size)<.00005,'Review 111 stripe on '+key+' '+[size,covered])
 }
 assert(m.pos.length===m.col.length&&m.pos.every(Number.isFinite)&&m.col.every(Number.isFinite))
 return m
}
