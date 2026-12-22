// Three 2009 guardrail lines and a retaining edge just east of Weaver.
// Preserve the mapped curves. The layer has no section, finish or heights.
import rails from '../src/cherry-rails.json' with {type:'json'}
import {height} from './graded-height.mjs'
import {clamp,random} from '../src/geo.js'
import {stone} from './curbstone.mjs'
import {protectWalk} from './curb-margins.mjs'
import {sidewalk} from './path-clearance.mjs'
function run(points){
 const ds=[0]
 for(let i=1;i<points.length;i++)ds.push(ds[i-1]+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]))
 const length=ds.at(-1)
 function pos(s){
    s=Math.max(0,Math.min(length,s))
    let k=1
    while(ds[k]<s)k++
    return points[k].map((x,j)=>points[k-1][j]+(x-points[k-1][j])*(s-ds[k-1])/(ds[k]-ds[k-1]))
 }
 function frame(s){
    const [x,z]=pos(s),[u,v]=pos(s-.39),[a,b]=pos(s+.39)
    const angle=Math.atan2(b-v,a-u)
    const y=(height(x,z)*2+height(u,v)+height(a,b))*.25
    return {x,y,z,angle,at:(d,h)=>[x-d*Math.sin(angle),y+h,z+d*Math.cos(angle)]}
 }
 return {length,frame,ds}
}
// Keep oriented collision footprints aligned to the measured segments.
export const railSolids=[]
for(const [id,,p]of rails.lines)for(let j=1;j<p.length;j++){
 const [x,z]=p[j-1],[u,v]=p[j],d=id===1138?.34:id===1969?.132:.34
 railSolids.push([(x+u)*.5,(z+v)*.5,Math.hypot(u-x,v-z)+.036,d,Math.atan2(v-z,u-x),[]])
}
export function roadsideRails(block){
 for(const item of railSolids)block(item[0],item[1]).solids.push(item)
 for(const [id,,p]of rails.lines){
    const {length,frame,ds}=run(p),r=random(id*7321)
    const m=block(...p[0]).mesh
    const wall=id===1138,walk=id===1969
    const sign=id===1906?-1:1
    const n=Math.round(length/(wall?1.18:walk?2.26:1.91))
    const pitch=length/n
    function step(a,b){
       // Keep automatic trees clear of the barrier.
       const v=[a.at(-.2,0),b.at(-.2,0),a.at(.2,0),b.at(.2,0)].flat()
       protectWalk(v,0);protectWalk(v,3)
    }
    if(wall){
       m.frame()
       for(let i=0;i<n;i++){
          const a=frame(i*pitch+.007),b=frame((i+1)*pitch-.007),unit=Math.floor(r()*8)
          step(a,b)
          for(const k of [1,-1]){
             stone(m,a.at(k*.153,-.38),b.at(k*.153,-.38),b.at(k*.153,.22),a.at(k*.153,.22),unit,0,.86,k<0)
             stone(m,a.at(k*.18,.217),b.at(k*.18,.217),b.at(k*.18,.286),a.at(k*.18,.286),unit,.86,1,k<0)
          }
          stone(m,a.at(-.18,.286),b.at(-.18,.286),b.at(.18,.286),a.at(.18,.286),unit,0,.45,true)
          for(const f of [a,b])m.quad(f.at(-.16,-.38),f.at(.16,-.38),f.at(.16,.273),f.at(-.16,.273),'#615e51')
       }
       continue
    }
    for(let j=0;j<=n;j++){
       const end=j===0||j===n
       const s=j*pitch+(j===0?.108:j===n?-.108:0)
       const a=frame(s)
       m.frame(a.x,a.y,a.z,a.angle)
       if(walk){
          m.box(0,.421,0,.122,1.382,.122,'#675741')
          m.box(0,1.118,0,.134,.033,.135,'#998065')
          for(const h of [.464,.979])m.rod([0,h,.060],[0,h,.096],.021,.018,'#504634',8)
       }else{
          const y=.46+.155*clamp(Math.min(s,length-s)/1.9)
          const wood=['#665844','#86735c','#725c46','#776852'][Math.floor(r()*4)]
          m.box(0,(y-.142)*.5,-sign*.086,.17,y+.426,.167,wood)
          m.box(0,y+.145,-sign*.086,.168,.015,.163,'#9d8a6b')
          m.box(0,y,sign*.027,.125,.231,.087,'#655e53')
          m.rod([0,y,sign*.091],[0,y,sign*.132],.029,.024,'#636565',8)
          if(j%5===1||end){
             m.box(0,y+.177,-sign*.066,.072,.132,.037,'#a6a39a')
             m.box(0,y+.196,-sign*.066,.079,.061,.04,'#f4e7ba')
          }
       }
    }
    m.frame()
    // Folded strip, dark back and bright rolled edges. A broad two-rail
    // timber fence follows the third recorded line on the far side of the walk.
    const pts=Array.from(new Set([...ds,...Array.from({length:n*3},(_,i)=>i*pitch/3)])).sort((x,y)=>x-y)
    for(let j=1;j<pts.length;j++){
       const s=pts[j-1],t=pts[j],a=frame(s),b=frame(t)
       step(a,b)
       if(sidewalk(a.x,a.z,walk?.19:.37))throw Error('Check rail clearance '+id)
       const band=(c,d,e,f,color)=>m.quad(a.at(c,e),b.at(c,e),b.at(d,f),a.at(d,f),color)
       if(walk){
          for(let h of [.463,.98]){
             band(.025,.025,h-.068,h+.068,'#7f694a')
             band(-.025,-.025,h+.068,h-.068,'#806f56')
             band(-.025,.025,h+.068,h+.068,'#ab9571')
             band(.025,-.025,h-.068,h-.068,'#594832')
          }
          continue
       }
       const top=d=>.46+.155*clamp(Math.min(d,length-d)/1.9)
       const section=[[.054,-.157],[.112,-.157],[.164,-.083],[.164,-.058],[.094,-.008],[.094,.008],[.164,.058],[.164,.083],[.112,.157],[.054,.157]]
       const shades=['#605f57','#858781','#a2a39a','#babbb1','#787a77','#727572','#9a9c96','#bfc0b8','#c6c5b8']
       for(let k=1;k<section.length;k++){
          const [u,h]=section[k-1],[v,y]=section[k]
          m.quad(a.at(sign*u,top(s)+h),b.at(sign*u,top(t)+h),b.at(sign*v,top(t)+y),a.at(sign*v,top(s)+y),shades[k-1])
       }
       if(j===1||j===pts.length-1){
          const f=j===1?a:b,q=top(j===1?s:t)
          m.quad(f.at(sign*.032,q-.157),f.at(sign*.166,q-.157),f.at(sign*.166,q+.157),f.at(sign*.032,q+.157),'#777b79')
       }
    }
 }
}
