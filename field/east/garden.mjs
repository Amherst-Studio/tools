import {eastFlowers} from './flowers.mjs'
// Cherry Lane 4571. Preserve legacy border seeds, detached beds, mailbox and
// all neighbouring plantings. Only the clumps on 1078 and 2427 move.
import {frontage4571,record,world} from './house.mjs'
import {height} from '../../graded-height.mjs'
import {random} from '../../../src/geo.js'

export function detachedGarden(h){
 if(h.townStructure!==4571)return h
 const old=frontage4571(h)
 return {...old,drive:{...old.drive,surface:old.drive.surface.grain}}
}

export function eastHedge(m,h,plants,lot){
 const {yaw,world:prior}=h
 if(h.id!==86||Math.abs(yaw-2.90454)>1e-7)throw Error('Restore the planted frame of 4571')
 // The earlier house consumed 52 draws before the first border station.
 // Continue this stream separately so no shell revision can reroll a bed.
 const r=random(Math.imul(2654435761,h.id+119))
 for(let i=0;i<52;i++)r()
 const [l,,right,front]=h.parts[0],c=Math.cos(record.yaw),s=Math.sin(record.yaw)
 for(let j=0;j<10;j++){
   const u=l+.6+j*(right-l-1.2)/9,v=front+(1.24+r()*.61)
   if(j===4||j===5)continue
   const a=yaw+(r()-.5)*.63,size=.51+r()*.48
   // Old bed lips project into the registered paving. Keep all flowers,
   // edge stones and seeds, moving the three groups as whole units.
   const [du,dv]=j===7?[0,.17]:j===8?[0,.59]:j===9?[-.57,1.55]:[0,0]
   const place=(p,q)=>{
     const [x,z]=prior(p,q)
     return [x+c*du-s*dv,z+s*du+c*dv]
   }
   if(lot){
     const start=m.pos.length
     lot.border(m,j<7?h:{...h,world:place},u,v,j)
     if(j>=7)eastFlowers(m,start,j)
   }
   let [x,z]=prior(u,v)
   // This one brush alone overhangs the walk by .157 m at alpha=.42.
   if(j===3){x-=.46*s;z+=.46*c}
   plants.push([6+(h.id+j%2)%3,x,height(x,z)-.075,z,a,size*.253,.092*size+.01,size*.186])
 }
 eastFoundation(m)
}

// 31 clumps coincide with the restored sill and the lower garage wall.
// Keep the four-blade shapes and replant along the western shoulder.
// Other affected tips are nudged past the irregular asphalt edge.
export function eastFringe(m,h,X,Z){
 const [u,v]=h.local(X,Z),i=m.pos.length-36
 let x=X,z=Z
 if(v<4.4&&u>2.40&&u<9.32){
   const t=(u-2.65)/6.6
   ;[x,z]=world(9.43+.34*t+.08*Math.cos(v*17),3.76+t*6.64+.16*Math.sin(u*22))
 }else{
   const lot=h.drive.surface
   let min=1
   for(let j=i;j<m.pos.length;j+=3)min=Math.min(min,h.drive.gap(m.pos[j],m.pos[j+2]))
   if(min>=0)return
   ;[x,z]=world(u+(u>6?1:-1)*(.025-min),v)
 }
 const dy=height(x,z)-height(X,Z)
 for(let j=i;j<m.pos.length;j+=3){
   m.pos[j]+=x-X;m.pos[j+1]+=dy;m.pos[j+2]+=z-Z
 }
}

// Two groups of 2015 last returns above local grade. Species, leaf tones
// and habit inferred. Keep a narrower envelope on the walk side.
export function eastFoundation(m){
 const rnd=random(45712427)
 for(const [U,V,H,W,D] of [[-10.11,4.68,.754,.462,.414],[1.48,4.317,.869,.425,.318]]){
   const [x,z]=world(U,V),y=height(x,z)
   m.frame(x,y,z,record.yaw)
   const mix=(a,b,t)=>a.map((k,j)=>k+(b[j]-k)*t)
   const stem=(a,b,r)=>m.rod(a,b,r,r*.43,'#59402f',4)
   const polar=(a,r,t)=>[W*r*Math.cos(a),H*t,D*r*Math.sin(a)]
   for(let j=0;j<12;j++){
     const a=j*2.39996+rnd()*.24,t=(j+.35)/12,R=.73*Math.sqrt(t)
     const p=polar(a+.12,.071,-.089),q=polar(a-.13,.44*R,.24+rnd()*.15)
     stem(p,q,.013)
     for(let k=0;k<4;k++){
       const b=a+(k-1.5)*.344,lo=k===0
       const e=polar(b,R*(.73+.35*rnd()),lo?.27+.12*rnd():.977-.40*t-rnd()*.165)
       const root=lo?mix(p,q,.53):q
       stem(root,e,.006)
       for(let i=0;i<7;i++){
         const r=mix(root,e,(i+1)/7),theta=i*2.4+b,L=.062+.051*rnd()
         const C=Math.cos(theta)*L,S=Math.sin(theta)*L,rise=.008+rnd()*.043
         const colour=['#3c4a26','#47572b','#5d692e','#777733','#8a813a','#a87e38'][Math.min(5,Math.floor(rnd()*3.34+r[1]*3.24))]
         const tip=[r[0]+C,r[1]+rise,r[2]+S]
         for(const sign of [-1,1]){
           const side=[r[0]+C*.49+S*.28*sign,r[1]+rise*.71+.018,r[2]+S*.49-C*.28*sign]
           if(sign===1)m.tri(r,side,tip,colour);else m.tri(r,tip,side,colour)
         }
       }
     }
   }
 }
 m.frame()
}
