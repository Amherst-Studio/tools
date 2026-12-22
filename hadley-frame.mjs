// Aligned with the long north face of Hampshire Mall. +v runs into the site.
import data from '../src/hadley.json' with {type:'json'}
import {height} from './graded-height.mjs'
import {inside} from '../src/geo.js'
export const [X,Z,A]=data.frame, C=Math.cos(A),S=Math.sin(A)
export const world=(u,v)=>[X+u*C-v*S,Z+u*S+v*C]
export const local=(x,z)=>[(x-X)*C+(z-Z)*S,(z-Z)*C-(x-X)*S]
export const grade=(u,v)=>height(...world(u,v))
export const tile=(x,z)=>Math.floor(x/144)+','+Math.floor(z/144)
export const paving=[
 [-243,7,-206,-42,-175,-85,-144,-96,15,-96,42,-100,81,-117,268,-118,290,-92,291,-67,214,32,210,52,210,205,183,230,-83,230,-132,181,-240,181],
 [-147,-96,-147,-121,-132,-141,-76,-141,-76,-156,-19,-159,4,-147,4,-94],
 [21,-139,22,-185,64,-185,64,-140],
 [79,-137,79,-183,131,-183,131,-137],
 [174,-183,211,-183,205,-177,200.5,-164,200.5,-127,207,-118,179,-118,184.3,-128,184.3,-171,181,-178]
]
export const onLot=(x,z)=>{
 if(x< -3090||x> -2360||z<3340||z>4030)return false
 const [u,v]=local(x,z)
 return paving.some(p=>inside(u,v,p))
}
export const wings=data.wings
