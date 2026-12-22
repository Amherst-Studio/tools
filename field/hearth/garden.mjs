// The oval beside 1077 has a low cluster of 2015 returns and a dark
// outline in the 2025 spring ortho. Branching, species and autumn tint
// are interpretation. The stems have individual terrain contacts.
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {height} from '../../graded-height.mjs'
import {random} from '../../../src/geo.js'

const X=670.94,Z=-1024.56
export function garden(m){
 const y=height(X,Z),rnd=random(1751077),low=random(24281077)
 m.frame(X,y,Z)
 const point=(a,r,h)=>[Math.cos(a)*r*.88,h,Math.sin(a)*r]
 const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
 // Each new shoot carries a fan of folded leaves. Let the warmest
 // tips break up the deeper shaded foliage of the previous season.
 const old=['#455029','#4a5734','#4c6334','#586938','#57562a']
 const sun=['#697834','#78803f','#849546','#a38a43','#847734','#737d37','#a8622b']
 function leaf(p,a,l,up,bright,rndBranch=rnd){
    const c=Math.cos(a),s=Math.sin(a),v=l*(.18+.15*rndBranch())
    const at=(t,h,d=0)=>[p[0]+l*c*t-s*d*v,p[1]+up*t+h,p[2]+l*s*t+c*d*v]
    const tip=at(1,-.024),ridge=at(.51,.027),bank=bright?sun:old
    const hue=bank[Math.floor(rndBranch()*bank.length)]
    for(const side of [-1,1]){
       const fold=at(.45,.012*rndBranch(),side)
       const a=side===1?fold:ridge,b=side===1?ridge:fold
       m.tri(p,a,b,hue);m.tri(b,a,tip,hue)
    }
 }

 for(const [count,radius,high] of [[1,.015,1.068],[6,.196,.971],[10,.37,.802],[14,.51,.579]]){
   for(let j=0;j<count;j++){
     const a=(j+.24*rnd())*Math.PI*2/count+radius*12
     const foot=point(a+.8*(low()-.5),radius*(.085+.29*low()),0)
     foot[1]=height(X+foot[0],Z+foot[2])-y-.075
     const top=high+(rnd()-.5)*.076
     const fork=point(a-.28+.37*low(),radius*(.57+.17*low()),top*(.47+.12*low()))
     // Flared root buried in soil, turning into a thin, crooked twig
     // just above grade. Outer stems carry a second, low leafy shoot.
     const knee=point(a+.95*(low()-.5),radius*(.11+.24*low()),foot[1]+.13+.052*low())
     const twig=.0048+.0041*low()
     m.rod(foot,knee,.022,twig,'#554832',4)
     m.rod(knee,fork,twig,.005,'#655137',4)
     if(radius>.3){
       const start=mix(knee,fork,.15+.12*low())
       const tip=point(a-.27+.61*low(),radius*(.81+.24*low()),.182+.194*low())
       tip[1]+=height(X+tip[0],Z+tip[2])-y
       m.rod(start,tip,.005,.0026,'#51412e',3)
       for(let q=0;q<10;q++){
         const angle=a+(low()-.5)*2.58
         leaf(mix(start,tip,(q+1)/10),angle,.107+low()*.083,.116*low()-.034,q>5&&low()<.35,low)
       }
     }
     for(let k=-1;k<=1;k++){
       const r=radius+(k===0?.033:-.051)+.029*rnd(),head=point(a+.31*k,r,top-.097*Math.abs(k))
       m.rod(fork,head,.005,.0028,'#675137',3)
       for(let q=0;q<10;q++){
          const t=(q+1)/10
          leaf(mix(fork,head,t),a+2.4*q+.41*rnd(),.116+.077*rnd(),.063+rnd()*.068,t>.48&&rnd()>.25)
       }
     }
   }
 }
 m.frame()
 return m
}

// Precompute a sparse colour overlay from the current 175 mesh. Mask
// out every driveway, footpath, bed and curb, including a bilinear texel
// of padding. No changes to the surveyed geometry or the base map.
export function meadow(resources=process.env.HEARTH_RESOURCES||'Unity/Assets/Resources'){
 const read=name=>readFileSync(join(resources,name))
 const area=read('Cherry.bytes'),original=read('YardSurface.bytes')
 const row=864,w=row,h=768,skip=new Uint8Array(w*h)
 const header=4+area.readUInt32LE()*8,count=(area.length-header)/72
 if(original.length!==4*w*h||!Number.isInteger(count))throw Error('Unexpected Cherry data')
 for(let i=0;i<count;i++){
   const a=header+36*i,kind=area.readFloatLE(a+count*36)
   if(![-1,-2,-14,-17,-27].includes(kind))continue
   const x=[0,12,24].map(k=>4*(area.readFloatLE(a+k)-552)-.5)
   const z=[0,12,24].map(k=>4*(area.readFloatLE(a+k+8)+1176)-.5)
   const min=Math.max(0,Math.floor(Math.min(...x))-1),max=Math.min(w,Math.ceil(Math.max(...x))+2)
   for(let j=Math.max(0,Math.floor(Math.min(...z))-1);j<Math.min(h,Math.ceil(Math.max(...z))+2);j++)
     if(min<max)skip.fill(1,j*w+min,j*w+max)
 }
 const clamp=x=>Math.max(0,Math.min(1,x))
 const byte=x=>Math.round(255*clamp(x/255))
 const {plantings,orchard}=JSON.parse(read('LoopPlants.json'))
 const roots=[[X,Z,.81],...plantings.filter(([,x,,z])=>x>645&&x<681&&z> -1037&&z< -1000)
     .map(([,x,,z,,r])=>[x,z,Math.min(1.18,r*3.7)]),
     ...orchard.filter(([x,z])=>x>640&&x<683&&z> -1044&&z< -1000).map(([x,z,r])=>[x,z,1.12+.052*r])]
 const runs=[],c=Math.cos(-2.851),s=Math.sin(-2.851)
 for(let j=530;j<695;j++){
   let start=-1,patch=[]
   function flush(){
      if(start<0)return
      const header=Buffer.alloc(6)
      header.writeInt32LE(start);header.writeUInt16LE(patch.length/4,4)
      runs.push(header,Buffer.from(patch));start=-1;patch=[]
   }
   for(let i=352;i<532;i++){
     const idx=j*w+i,k=4*idx,x=552+(i+.5)/4,z=-1176+(j+.5)/4
     const u=(x-662)*c+(z+1016)*s,v=(z+1016)*c-(x-662)*s
     const edge=clamp(Math.min(u+16,15-u,v+9,20-v)/2.6)
     if(!edge||skip[idx]||original[k]>213){flush();continue}
     const d=Math.cos(.48*u+.63*v+.51*Math.sin(.83*v))
     const patches=.41*d+.33*Math.sin(.28*u-.61*v)+.26*Math.sin(.92*u+.16*v)
     const seed=Math.sin(3.2*x+1.1*z)*Math.cos(2.73*z-1.12*x)
     const tired=clamp((patches+.15*seed-.05)*1.6)
     let bed=0,shade=0
     for(const [px,pz,r] of roots){
        const q=Math.hypot(x-px,z-pz)/r+.095*seed
        bed=Math.max(bed,clamp((1.46-q)*1.38))
        shade=Math.max(shade,clamp(1-q*.76)**2)
     }
     if(start<0)start=idx
     const R=original[k],G=original[k+1],A=original[k+3]
     patch.push(byte(R+edge*((218-R)*shade+9*tired)),
       byte(G+edge*(Math.max(G,192*bed+28*tired)-G)),original[k+2],
       byte(A+edge*(30*patches-27*tired+12*seed-23*bed)))
   }
   flush()
 }
 const prefix=Buffer.alloc(4)
 prefix.writeInt32LE(runs.length/2)
 return Buffer.concat([prefix,...runs])
}
