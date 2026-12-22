// The class default is a symmetrical 8.6 m corridor. The lane at 497
// instead has a narrow grass divider to its south and pavement extending
// farther north than the default. Independently check the entire recorded
// width in the packed terrain, including the extra parking strip.
import assert from 'node:assert/strict'
import entrance from '../../src/entrance-574.json' with {type:'json'}
import {inside} from '../../src/geo.js'
const north=entrance.northEdge,south=[[-38.5,-523.18],...entrance.southTravelEdge.slice(1)]
const bay=entrance.parkingStrip.flat()
function z(line,x){
 const k=line.findIndex(row=>row[0]>x)
 assert(k>0)
 const [a,b]=line[k-1],[c,d]=line[k]
 return b+(x-a)*(d-b)/(c-a)
}
export function divider574(x,s){
 // The divider tapers diagonally into the first stall.
 return x>=-38.5&&x<56.58&&s>z(south,x)+.07&&s<z(south,x)+1.36&&!inside(x,s,bay)
}
export function check574(roads,surface){
 const [name,t,p]=roads[574]
 assert.equal(name,'497 East Pleasant Street')
 assert.equal(t,1)
 assert.deepEqual(p.slice(0,8),[-54.9,-529.5,-46.5,-528.4,115.1,-510.3,193.4,-498.4])
 let lane=0,parking=0,divider=0
 for(let x=-38.25;x<130;x+=.5){
   const top=z(north,x),bottom=z(south,x)
   assert(bottom-top>=7.42&&bottom-top<(x< -37?9.03:8.32))
   for(let s=-534.75;s<-499;s+=.5){
     const travel=s>=top&&s<=bottom
     if(travel||inside(x,s,bay)){
       assert.equal(surface(x,s),0,'unsealed access or parking surface '+[x,s])
       if(travel)lane++;else parking++
     }else if(x<54&&s>=bottom+.36&&s<bottom+1.16){
       assert.equal(surface(x,s),2,'missing surveyed grass divider '+[x,s])
       divider++
     }
   }
 }
 assert(lane>5000&&parking>640&&divider>245)
 return {lane,parking,divider}
}
