// Same authored surfaces as loopApron and plantStreets. The lot sits in
// the west/south quarter of 3,-10, so no horizon grid boundary can split
// either polygon. Every 6/12/36 m pair gets its own clipped, draped copy.
import {Model} from '../../../src/models.js'
import {lot,record} from './house.mjs'
import {terrainPatch} from '../../hillside.mjs'
import {height} from '../../graded-height.mjs'
import {plane} from '../../site-tools.mjs'
import {texturedBlock} from '../../court/far.mjs'

const axes=[6,12,36]
function lotVariant(dx,dz){
 const m=new Model()
 const [X,Z]=lot.line[0],[U,V]=lot.line[9]
 const t=Math.atan2(V-Z,U-X),d=4.93+.21*(lot.id%5)
 const c=Math.cos(t)/d,s=Math.sin(t)/d
 function vertex([u,v],slot,lift){
   const x=Math.fround(u*dx/3),z=Math.fround(v*dz/3)
   if(x<=432||x>=504||z<=-1368||z>=-1296)throw Error('Review Cherry Lane drape quadrants')
   const a=dx*Math.floor(x/dx),b=dz*Math.floor(z/dz),r=(x-a)/dx,q=(z-b)/dz
   const A=height(a,b),B=height(a+dx,b),C=height(a,b+dz),D=height(a+dx,b+dz)
   const y=(r+q<=1?A*(1-r-q)+B*r+C*q:D*(r+q-1)+B*(1-q)+C*(1-r))-.54+lift
   const uv=slot===-2?[(x-X)*c+(z-Z)*s,(z-Z)*c-(x-X)*s]:[x/3.4,z/3.4]
   return [x,y,z,slot,...uv]
 }
 for(const [surface,slot,lift] of [[lot,-2,.026],[lot.walk,-17,.036]]){
   // Start with the exact clipped footprints, including small-area
   // rejections at the 3 m terrain edges, and then split coarse diagonals.
   for(const tri of surface.triangles)terrainPatch(m,tri,lift,(_,points)=>{
     plane(points.map(([x,,z])=>[x*3/dx,z*3/dz]),ring=>{
       const vertices=ring.map(q=>vertex(q,slot,lift))
       for(let i=2;i<vertices.length;i++){
         const [a,b,c]=[vertices[0],vertices[i-1],vertices[i]]
         const side=(b[2]-a[2])*(c[0]-a[0])-(c[2]-a[2])*(b[0]-a[0])
         if(side<-.000002)throw Error('Inverted Cherry apron')
         if(side<.000002)continue
         for(const [x,y,z,id,u,v] of [a,b,c]){
           m.pos.push(x,y,z)
           m.col.push(id,u,v)
         }
       }
     })
   })
 }
 return texturedBlock(m,record.x,record.z).subarray(12)
}

export function ridgeLotBytes(){
 if(lot.id!==989||lot.walk.source!==2047)throw Error('Review RidgeLot owner')
 return Buffer.concat([Buffer.alloc(4),...axes.flatMap(dz=>axes.map(dx=>lotVariant(dx,dz)))])
}
