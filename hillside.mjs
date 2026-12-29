import {hasPorch,entranceAt,siding,porchFront} from './porch-10484.mjs'
import {home4571,frontage4571,entry4571,record as eastRecord,openings as eastOpenings} from './field/east/house.mjs'
import {trim4571} from './field/east/trim.mjs'
import {eastHedge} from './field/east/garden.mjs'
import {joinery} from './field/ridge/joinery.mjs'
import {entry4623,home4623} from './field/ridge/house.mjs'
import {garageWing,cherryStoop} from './maple-detail.mjs'
import {hipRoof,panels,pane} from './loop-detail.mjs'
// Original modular New England exterior architecture. Plan dimensions, ridge
// heights and roof axes come from neighborhood-survey.py. Openings, trim,
// porch dimensions, plantings and paint are interpretive.
import {random,clamp,mix} from '../src/geo.js'
import {height} from './graded-height.mjs'
import {ruralBox} from './postbox.mjs'
import {protectWalk} from './curb-margins.mjs'
import {onFrontage} from './frontage-surfaces.mjs'
import {mailSite,sidewalk} from './path-clearance.mjs'
import {curbGap} from './house-sites.mjs'
const tau=Math.PI*2,ivory='#ede9d8',putty='#b6b2a5',iron='#333839',glass='#ffff00',gold='#b69b63'
const shutters=['#373e3d','#35463e','#445363','#793c36','#354551','#5e514b','#45514c','#293134']
const doors=['#514438','#534032','#3e5a5b','#7b2c2b','#67332c','#243c4b','#c09a55']
const driveColor=-2,cladding=-1
function surface(m,vertices,slot,uv){
 for(let i=2;i<vertices.length;i++)for(const k of [0,i-1,i]){
   m.pos.push(...m.point(...vertices[k]))
   m.col.push(slot,...uv(vertices[k]))
 }
}
function panel(m,x,y,z,w,h,tint){
 m.quad([x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z],tint)
}
const wallPoint=(s,u,v)=>s===3?[-v,u]:s===2?[-u,-v]:s===1?[v,-u]:[u,v]
export function houseMesh(m,h,plantings,lot,features){
 const {id,x,z,yaw,base,parts,drive,world}=h
 const rnd=random(Math.imul(2654435761,id+119)),pick=arr=>arr[Math.floor(rnd()*arr.length)]
 const porch=hasPorch(h)
 const paint=porch?4:h.loop?[2,10,3,1,15,11,9,0,15][id-80]:pick([1,2,3,5,6,7,9,10,11,12,13,15,15]),tile=[paint%4,3-(paint>>2)]
 const accent=pick(shutters),wood=pick(doors),trim=porch?'#786652':pick([ivory,ivory,'#d9d5c6','#eadfc5','#dedbd0'])
 if(h.townStructure===4571){
   if(h.record!==eastRecord.record||id!==86||drive.surface.id!==1078)throw Error('East Cherry lot changed')
   if(h.resolveEntrance)return {entry:entry4571}
   const front=home4571(m,true)
   trim4571(m,eastRecord,eastOpenings,true)
   m.eastShellEnd=m.pos.length/9
   frontYard(m,frontage4571(h),front.entry,rnd,accent,plantings,lot)
   return front
 }
 if(h.townStructure===4623){
   if(id!==63||h.record!=='116928_906223')throw Error('Cherry Lane site changed')
   if(h.resolveEntrance)return {entry:entry4623}
   const front=home4623(m)
   joinery(m)
   frontYard(m,h,front.entry,rnd,accent,plantings,lot)
   return front
 }
 const ground=(u,v)=>height(...world(u,v))-base
 const frame=(u=0,v=0,a=0)=>m.frame(...[world(u,v)[0],base,world(u,v)[1],yaw+a])
 // Town structure 4592 has a shallow rear return over the garage.
 // Evaluate siding, bargeboards and roof using the same measured plane.
 const slopeAt=(p,q)=>h.garageRearPitch&&p===solid[1]&&q<p[5]?h.garageRearPitch:p[7]
 const span=(p,u,v)=>h.hip?p[6]-p[7]*(p[3]-p[1])*.5:p[6]-slopeAt(p,p[4]?u:v)*Math.abs(p[5]-(p[4]?u:v))
 const main=parts.find(w=>drive?.wing!==w&&w[2]-w[0]>4)||parts[0]
 const solid=parts.map(w=>w.map(Number))
 // Maintain clearance for the doors in the presence of sloping yards.
 // Short strips at roof returns use subdued trim instead of full windows.
 for(const [i,w] of solid.entries()){
  const [l,t,r,b,o,mid,peak,slope]=w
  const far=o?Math.max(mid-l,r-mid):Math.max(mid-t,b-mid)
  const maxGround=Math.max(ground(l,b),ground(r,b),ground(l,t),ground(r,t))
  // The two uphill lots have low, long front eaves. Hold the measured
  // ridge height and ease the roof slope enough for the entrance trim.
  const lowEntrance=i===0&&((h.northern&&(x===-290.8||x===-32.5))||
    (h.infill&&[-123,-121.4,294.5,308.6].includes(x)))
  const entryEave=lowEntrance?Math.max(ground((l+r)/2,b),ground((l+r)/2,b+1.42))+2.57:0
  const floor=parts[i]===drive?.wing?Math.max((ground(...wallPoint(drive.side,drive.u,drive.v)))+2.58,maxGround+1.75):Math.max(2.4,maxGround+1.82,entryEave)
  w[7]=Math.max(.103,Math.min(slope,(peak-floor)/far))
  w[6]=Math.max(peak,floor+far*w[7])
 }
 let bay=drive?.wing,opening=drive
 const frontSpaces=[]
 function wallRuns(i,side){
   const [l,t,r,b]=parts[i]
   const rot=(p)=>side===0?p:side===1?[-p[3],p[0],-p[1],p[2]]:side===2?[-p[2],-p[3],-p[0],-p[1]]:[p[1],-p[2],p[3],-p[0]]
   const [a,,c,d]=rot([l,t,r,b])
   let spans=[[a,c]]
   for(let j=0;j<parts.length;j++){
     const [p,q,r,s]=rot(parts[j])
     if(j===i||q>d+.05||s<d+.05)continue
     spans=spans.flatMap(([l,r1])=>p>=r1||r<=l?[[l,r1]]:[[l,p],[r,r1]].filter(([a,b])=>b-a>.12))
   }
   return {spans,d}
 }
 // Choose a real exposed wall span. Side entries are allowed where
 // the historic private walk meets a side wall. Fit door, landing and
 // shutters to that span in the same coordinate frame as the garage.
 for(const side of drive?.surveyed&&drive.surface.anchor?[0,1,2,3]:[0])
 for(let i=0;i<parts.length;i++){
  const {spans,d}=wallRuns(i,side)
  for(const [a,c] of spans){
   const runs=parts[i]===bay&&side===(drive.side||0)?[[a,Math.min(c,drive.u-drive.width*.5-.26)],[Math.max(a,drive.u+drive.width*.5+.26),c]]:[[a,c]]
   for(const [l,r]of runs){
    if(r-l<2.1)continue
    // PWALK 2001 ends in the notch beside the diagonal garage.
    if(h.annex&&(i!==1||side!==0))continue
    if(h.townStructure===4592&&i!==2)continue // PWALK 2456 meets the centre bay.
    const center=(l+r)/2
    const options=h.annex?[-1.39]:drive?.surveyed&&r-l>3.2?[center,l+1.49,r-1.49,center*.5+(l+1.4)*.5,center*.5+(r-1.4)*.5]:[center]
    for(const u of options){
     const pt=wallPoint(side,u,d)
     const space=span(solid[i],...pt)-ground(...pt)
     if(space<2.46)continue
     let score=Math.min(r-l,13)+Math.min(5,space)+d*.62-Math.abs(u)*.45+(parts[i]===main?3:0)
     if(drive?.surveyed){
       const [x,z]=world(...wallPoint(side,u,d+2.4))
       const clearance=drive.gap(x,z),target=drive.surface.anchor
       score=.26*score-(side?3:0)-Math.abs(u-center)*.33
       if(target)score-=Math.hypot(x-target[0],z-target[1])*.99
       if(clearance<1.2)score-=11+Math.max(0,-clearance)
       for(let offset of [-1.05,0,1.05]){
         for(let dist of [.4,1.45,2.5,3.2]){
           const [a,b]=wallPoint(side,u+offset,d+dist)
           if(parts.some(([l,t,r,v],j)=>j!==i&&a>l&&a<r&&b>t&&b<v))score-=27
         }
       }
     }
     const half=Math.min(u-l,r-u)
     frontSpaces.push({i,l:u-half,r:u+half,d,u,score,side})
    }
   }
  }
 }
 const entry=porch?entranceAt(h):frontSpaces.sort((a,b)=>b.score-a.score)[0]
 if(!entry)throw Error('Entrance '+id)
 if(features){
   opening=features(h,entry,solid)
   bay=opening?.wing
 }
 const stepPoint=(u,v)=>wallPoint(entry.side,u,v)
 const atEntry=(u,v)=>ground(...stepPoint(u,v))
 const entryStep=atEntry(entry.u,entry.d+1.42)
 const entryBase=Math.max(atEntry(entry.u,entry.d)+.12,entryStep+.26)
 const porchStyle=pick([0,1,1,2,3])
 const shouldShutter=!porch&&rnd()<.67
 const shade=pick(['#c5bfb0','#9c9d98','#dfd7c1','#b6ae99'])
 function sash(u,v,w,y,h,s,decor){
   m.box(u,y,v+.043,w+.14,h+.15,.128,trim)
   pane(m,u,y,v+.119,w,h)
   if(decor||rnd()<.38){
    panel(m,u,y+h*.34,v+.133,w-.04,h*(.1+rnd()*.19),shade)
    if(rnd()<.55)for(let q of [-1,1])panel(m,u+q*w*.401,y,v+.137,.117,h-.02,shade)
   }
   panel(m,u,y,v+.16,w+.048,.065,trim)
   if(decor){
    for(const q of [-1,1]){
     panel(m,u+w*q*.166,y,v+.148,.031,h,trim)
     panel(m,u,y+q*h*.25,v+.152,w,.028,trim)
     if(s){
       const p=u+q*(w/2+.275)
       m.box(p,y,v+.038,.341,h+.17,.118,accent)
       for(const k of [-1,1]){
        panel(m,p,y+k*h*.254,v+.108,.262,h*.426,'#262a2c')
        panel(m,p,y+k*h*.254,v+.121,.236,h*.373,accent)
       }
     }
    }
    m.box(u,y-h/2-.066,v+.128,w+.29,.099,.233,putty)
    m.box(u,y+h/2+.099,v+.062,w+.249,.128,.179,trim)
   }else panel(m,u,y,v+.15,.05,h,trim)
 }
 function overhead(w){
   const {u,v,width}=opening
   const [a,b]=wallPoint(opening.side,u,v)
   const y=ground(a,b),rise=clamp(span(w,a,b)-y-.43,2.02,2.43)
   m.box(u,y+rise/2-.09,v+.058,width+.24,rise+.48,.202,trim)
   panel(m,u,y+rise/2-.21,v+.171,width+.06,rise+.43,iron)
   panel(m,u,y+rise/2-.18,v+.18,width,rise+.33,putty)
   const carriage=h.loop&&[616.1,687.9,723.7].includes(x)
   const cols=carriage?6:width>4?8:4,dx=width/cols
   for(let i=0;i<cols;i++)for(let j=0;j<4;j++){
    const a=u-width*.5+dx*(i+.5),b=y+(j+.5)*rise/4
    panel(m,a,b,v+.189,dx-.019,rise/4-.023,trim)
    panel(m,a,b,v+.201,dx-.123,rise/4-.144,j===3?glass:putty)
    if(j<3)panel(m,a,b-.012,v+.212,dx-.173,rise/4-.19,trim)
    else panel(m,a,b,v+.212,.05,rise/4-.138,trim)
   }
   for(const s of [-1,1]){
    const a=u+s*(width/2+.27)
    m.box(a,y+1.91,v+.17,.183,.357,.21,iron)
    panel(m,a,y+1.91,v+.28,.135,.221,'#d1b988')
   }
   if(h.loop){
     if(carriage){
       for(let k=-1;k<=1;k++)m.box(u+k*width/2,y+rise/2,v+.228,.083,rise,.079,trim)
       for(const q of [-1,1]){
          for(const h of [.37,1.67]){
             const a=u+q*(width*.5-.214)
             m.box(a,y+h,v+.27,.331,.044,.032,iron)
             m.box(a+q*.12,y+h,v+.27,.063,.139,.037,iron)
          }
          m.box(u+q*.14,y+1.15,v+.264,.039,.274,.07,iron)
       }
     }else{
       m.box(u,y+.049,v+.24,width,.067,.06,'#57534b')
       m.box(u,y+.754,v+.24,.341,.045,.079,iron)
     }
     for(let s of [-1,1]){
       const a=u+s*(width/2+.27)
       m.box(a,y+2.112,v+.222,.306,.078,.316,iron)
       m.rod([a,y+2.13,v+.222],[a,y+2.289,v+.222],.205,.037,iron,4)
       m.box(a,y+1.72,v+.222,.242,.05,.256,iron)
     }
   }
   m.box(u,y+rise+.159,v+.138,width+.41,.148,.324,trim)
 }
 function entrance(w){
   const {u,d:v,l,r}=entry,y=entryBase
   const available=span(w,...stepPoint(u,v))-y
   const doorH=clamp(available-.31,1.95,2.27)
   m.box(u,y+doorH/2,v+.056,1.374,doorH+.13,.209,trim)
   m.box(u,y+doorH/2,v+.147,1.066,doorH,.116,wood)
   for(let i of [-1,1]){
    for(let j=0;j<2;j++){
     panel(m,u+i*.239,y+.266+j*.486,v+.218,.426,.408,'#382e29')
     panel(m,u+i*.239,y+.26+j*.486,v+.23,.377,.357,wood)
    }
    m.box(u+i*.846,y+1.78,v+.172,.2,.389,.24,iron)
    panel(m,u+i*.846,y+1.78,v+.301,.144,.286,'#e4d2aa')
   }
   for(let i=-1;i<=1;i++)for(let j=0;j<=2;j++)panel(m,u+i*.277,y+1.21+j*.276,v+.23,.25,.246,glass)
   m.ball(u+.416,y+1.06,v+.271,.067,.07,.072,gold)
   // At shallow setbacks fit the stoop parallel to the street. Projecting
   // a stock stair here would put the bottom tread in Pine Hollow.
   const space=(h.infill||h.village!==undefined)?Math.min(...[-1.18,0,1.18].map(dx=>curbGap(...world(u+dx,v)))):100
   if(space<4.2){
     const front=Math.min(1.49,space-.41)
     if(front<.15)throw Error("Recess entry at "+h.record+" by "+(.15-front))
     m.box(u,y-.57,v+front*.5,2.28,1.08,front,'#807c71')
     m.box(u,y-.035,v+front*.5,2.39,.09,front+.08,putty)
     for(let s of [-1,1])m.box(u+1.32*s,y-.45,v+front*.5,.38,.6,front,'#bcb09b')
     m.box(u,y+doorH+.15,v+.18,1.88,.18,.55,trim)
     entry.depth=front
     return
   }
   const awning=available>3.2&&porchStyle
   const width=Math.min((r-l)-.13,awning&&porchStyle===2?8.9:awning?3.77:2.39)
   const depth=awning?1.96:1.25
   const h0=Math.max(2,Math.ceil((y-atEntry(u,v+depth+.8))/.164))
   const steps=clamp(h0,2,9),rise=clamp((y-atEntry(u,v+depth+steps*.297))/steps,.098,.186)
   entry.depth=depth+steps*.297
   m.box(u,y-.734,v+depth/2,width,1.42,depth,'#8b8479')
   m.box(u,y-.041,v+depth/2,width+.12,.089,depth+.16,'#c6bba3')
   for(let j=0;j<steps;j++){
     m.box(u,y-(j+1)*rise-.382,v+depth+(j+.5)*.297,1.886,.762,.312,putty)
     m.box(u,y-(j+1)*rise-.026,v+depth+(j+.5)*.297,1.923,.075,.339,'#c8bdab')
   }
   m.box(u,y+doorH+.14,v+.14,1.675,.167,.415,trim)
   if(!awning)return
   const roofY=y+2.595
   for(let s of [-1,1]){
     const end=u+s*(width*.5-.151)
     m.box(end,y+1.31,v+depth-.17,.179,2.65,.18,trim)
     for(let d of [.12,2.46])m.box(end,y+d,v+depth-.17,.276,.24,.27,trim)
     if(width>3.08){
       m.box(end,y+.85,v+depth/2,.115,.111,depth-.2,trim)
       for(let j=1;j<10;j++)m.box(end,y+.44,v+depth*j*.092,.046,.865,.055,trim)
       const gap=width/2-1.06
       m.box(u+s*(.94+gap*.5),y+.86,v+depth-.17,gap,.117,.129,trim)
       for(let j=.97;j<width/2-.19;j+=.17)m.box(u+s*j,y+.425,v+depth-.17,.051,.843,.054,trim)
     }
   }
   m.box(u,roofY,v+depth*.49,width+.25,.171,depth+.39,trim)
   m.quad([u-width/2-.24,roofY+.517,v],[u-width/2-.24,roofY+.11,v+depth+.27],
      [u+width/2+.24,roofY+.11,v+depth+.27],[u+width/2+.24,roofY+.517,v],iron)
   m.box(u,roofY+.06,v+depth+.195,width+.48,.112,.153,accent)
 }
 for(let i=0;i<parts.length;i++){
   if(porch&&i===3){
     porchFront(m,h,entry,ground,surface)
     continue
   }
   const [l,t,r,b,axis,mid,peak,pitch]=solid[i]
   const width=r-l,depth=b-t
   const foot=clamp(Math.max(ground(l,b),ground(r,b),ground(l,t),ground(r,t))*.34+.29,-.19,.76)
   // Closed siding shells. Inset adjacent faces by millimetres to avoid
   // coincident triangles on the party wall between two attached volumes.
   const low=-3.45
   for(let side=0;side<4;side++){
     const {spans,d:v}=wallRuns(i,side)
     const a=side===0?l:side===1?-b:side===2?-r:t
     const e=side===0?r:side===1?-t:side===2?-l:b
     const point=(u,v)=>side===0?[u,v]:side===1?[v,-u]:side===2?[-u,-v]:[-v,u]
     const elevation=u=>span(solid[i],...point(u,v))
     const center=(a+e)*.5
     frame(0,0,-side*Math.PI/2)
     const gable=!h.hip&&(side%2)===1-axis
     const top=gable?(side===1||side===2?-mid:mid):0
     const cuts=gable?[a,top,e]:[a,e]
     const wallY=clamp(Math.min(elevation(a),elevation(e))-.09,2,9)
     for(let j=1;j<cuts.length;j++){
       const start=cuts[j-1],end=cuts[j],depth=v-.006
       const mask=([u,y])=>[(tile[0]+.5+(u-center)/Math.max(18.1,e-a+.96))*.25,(tile[1]+.52+clamp(y-foot,0,10.22)*.045)*.25]
       if(porch)siding(m,start,end,foot,v,elevation)
       surface(m,[[start,foot,depth],[end,foot,depth],[end,elevation(end),depth],[start,elevation(start),depth]],cladding,mask)
     }
     panel(m,center,(low+foot)/2,v-.004,e-a,foot-low,pick(['#847f78','#817a73','#a19a8e']))
     if(porch&&side===0)continue
     // Keep upper windows on the main wall above a lower porch roof.
     const abovePorch=h.loop&&side===0&&i===0&&x===742.5
     const runs=abovePorch?[[a,e]]:spans
     for(const [start,end]of runs){
       const run=end-start
       if(run<.36)continue
       if(!abovePorch)m.box((start+end)/2,foot+.08,v+.017,run,.158,.114,putty)
       for(const u of [start+.064,end-.064])m.box(u,(foot+elevation(u))/2,v+.017,.141,elevation(u)-foot,.153,trim)
       if(side===entry.side&&entry.i===i&&entry.u>=start&&entry.u<=end)entrance(solid[i])
       if(parts[i]===bay&&side===(opening.side||0)&&opening.u>=start&&opening.u<=end)overhead(solid[i])
       if(run<2.31)continue
       const rows=wallY>4.83||(Math.max(elevation((start+end)/2),wallY)>5.59&&wallY>4.6)?2:1
       for(let row=abovePorch?1:0;row<rows;row++){
        let spaces=[[start,end]]
        function exclude(x,r){
          spaces=spaces.flatMap(([a,b])=>x-r>b||x+r<a?[[a,b]]:[[a,x-r],[x+r,b]].filter(([a,b])=>b-a>1.94))
        }
        if(row===0){
          if(side===entry.side&&i===entry.i)exclude(entry.u,1.17)
          if(h.townStructure===3496&&i===0&&side===0)exclude(-6.22,1.61)
          if(side===2&&lot?.landing?.i===i)exclude(-lot.landing.door,1.19)
          if(parts[i]===bay&&side===(opening.side||0))exclude(opening.u,opening.width*.5+.59)
        }
        for(let [a,b]of spaces){
          const paired=h.townStructure===4592&&i===0&&side===0
          let n=paired?2:Math.max(1,Math.round((b-a)/(side===0?3.3:4.11)))
          let spacing=(b-a)/n
          for(let j=0;j<n;j++){
            let u=a+spacing*(j+.5),high=elevation(u)
            const [X,Z]=point(u,v)
            const floor=Math.max(foot+.12,ground(X,Z)+.49)
            const sill=row?Math.max(abovePorch?4.85:3.39,wallY-1.83):Math.max(floor,Math.min(1.07,wallY-1.67))
            const h=Math.min(side===0?1.327:1.17,Math.min(high,wallY)-sill-.24)
            if(h<.74)continue
            let y=sill+h*.5
            if(row&&side===entry.side&&entry.i===i&&sill<entryBase+3.05&&Math.abs(u-entry.u)<(porchStyle===2?5.14:2.68))continue
            const w=clamp(spacing*.39,.84,1.19)
            sash(u,v,w,y,h,shouldShutter&&spacing>w+1.005,side===0||side!==2&&run>8&&j===0)
          }
        }
       }
     }
     if(gable&&spans.length&&peak-wallY>1.81&&e-a>4.36){
       m.box(top,peak-1.077,v+.046,.71,.711,.184,trim)
       panel(m,top,peak-1.077,v+.15,.559,.569,iron)
       for(let j=-2;j<=2;j++)panel(m,top,peak-1.077+j*.099,v+.167,.555,.047,putty)
     }
   }
   if(h.hip){
    frame()
    hipRoof(m,solid[i],i===1,trim)
    continue
   }
   // Rotate the ridge onto local X. Each half is independently pitched,
   // with a rake board, drip edge and gutter terminating at the downspout.
   frame(0,0,axis?-Math.PI/2:0)
   const a=axis?-b:l,e=axis?-t:r
   // Extend the entrance gable back to its actual valley on the main
   // pitch. Its wall projects just 37 cm but its roof is much deeper.
   const entryBay=h.townStructure===4592?parts[2]:null
   const crossGable=entryBay&&i===2
   const start=a-.254,end=crossGable?-(solid[0][5]+(solid[0][6]-peak)/solid[0][7]):e+.254
   const center=crossGable?(start+end)*.5:(a+e)*.5
   for(let s of [-1,1]){
    const v=(axis?(s<0?l:r):(s<0?t:b))+.287*s
    const h=peak-slopeAt(solid[i],v)*Math.abs(v-mid),z0=mid
    const vs=[[start,peak,z0],[start,h,v],[end,h,v],[end,peak,z0]]
    if(s<0)vs.reverse()
    surface(m,vs,cladding,([u,y,v])=>[(tile[0]+.5+(u-center)/Math.max(18.8,end-start+.71))*.25,
       (tile[1]+.476-Math.abs(v-mid)*Math.min(.075,.451/Math.abs(vs[s<0?2:1][2]-mid)))*.25])
    // Stop the main gutter behind the projecting bay's two corner boards.
    // A continuous lip would emerge 2 mm through the upper siding.
    const eaves=entryBay&&i===0&&s===1?[[start,entryBay[0]],[entryBay[2],end]]:[[start,end]]
    for(const [left,right] of eaves){
      const c=eaves.length===1?center:(left+right)/2
      m.box(c,h-.123,v-s*.068,right-left,.207,.153,trim)
      m.box(c,h-.023,v+s*.02,right-left+.047,.069,.118,iron)
    }
    if(e-a>4.1)for(const u of [a+.165,e-.165]){
      m.rod([u,h-.1,v],[u,h-.42,v-s*.21],.058,.055,putty,5)
      if(entryBay&&!axis){
        // Follow the downhill grade and turn the outlet away from the wall.
        const wall=v-s*.21,toe=wall+s*.203
        const y=Math.max(ground(u,wall),ground(u,toe))+.195
        m.rod([u,h-.42,wall],[u,y,wall],.055,.055,putty,5)
        m.rod([u,y+.012,wall],[u,y-.09,toe],.058,.067,putty,5)
      }else m.rod([u,h-.42,v-s*.21],[u,-.31,v-s*.21],.055,.055,putty,5)
    }
    for(let u of [start,end]){
     m.rod([u,h-.068,v],[u,peak-.068,mid],.114,.114,trim,4)
     m.rod([u,h+.015,v],[u,peak+.018,mid],.046,.046,iron,4)
    }
   }
   m.box(center,peak-.014,mid,end-start+.087,.102,.188,iron)
   if(!axis&&parts[i]===main&&pitch>.55&&b-mid>2.88&&peak>5.68&&(peak-pitch*(b-mid)<4.54||(h.loop&&x===723.7))&&width>8.5){
     // Cape dormers. Both cheek walls stop on the existing roof plane.
     const n=width>13?3:2
     const depth=Math.min(3.4,(b-mid)*.74)
     const q=mid+depth,floor=peak-pitch*depth
     const top=Math.min(peak-.25,floor+1.895)
     const back=mid+(peak-top)/pitch
     if(top-floor>1.41)for(let k=0;k<n;k++){
       const u=l+width*(k+.72)/(n+.44)
       m.box(u,(floor+top)*.5,q-.071,1.638,top-floor,.15,trim)
       m.tri([u-.835,top,q],[u+.835,top,q],[u,top+.57,q],putty)
       sash(u,q,.843,(floor+top)/2,1.066,false,true)
       for(let side of [-1,1]){
         const p=u+side*.813
         m.tri([p,top,back],[p,floor,q],[p,top,q],putty)
         const A=[u,top+.63,q+.19],B=[u+side*.991,top-.035,q+.19]
         const left=[u,top+.63,Math.max(mid,back-1.2)],right=[u+side*.991,top-.035,back-.13]
         m.quad(...(side<0?[B,A,left,right]:[A,B,right,left]),iron)
         m.rod(A,B,.071,.071,trim,4)
         m.rod(B,right,.07,.07,trim,4)
       }
     }
   }
   const solar=i===0&&h.loop&&(x===742.5||x===651.4)
   if(solar)panels(m,solid[i],x===742.5?-1:1,x===742.5?11:7,2)
   if(h.townStructure===3705&&i===1)panels(m,solid[i],1,6,2)
   if(!solar&&parts[i]===main&&e-a>6.2&&id%4!==0){
     if(h.townStructure===4592){
       // Tall returns at the step between wings, centred over the party wall.
       const u=.55,v=2.02
       m.box(u,8.05,v,.81,5.96,1.12,'#ff00ff')
       m.box(u,11.05,v,.9,.134,1.23,'#786555')
       m.box(u,11.152,v,1.02,.114,1.354,'#a79982')
       for(let q of [-1,1])m.box(u,11.288,v+.258*q,.242,.163,.26,iron)
       continue
     }
     const u=a+(e-a)*(id%3?.215:.794),v=mid-.65
     m.box(u,peak-.15,v,.737,2.91,.79,'#ff00ff')
     m.box(u,peak+1.26,v,.876,.128,.945,'#786555')
     m.box(u,peak+1.35,v,.994,.12,1.04,'#a79982')
     for(let q of [-1,1])m.box(u+.198*q,peak+1.51,v,.226,.252,.226,iron)
   }
 }
 if(drive?.surveyed){
   entry.step=world(...stepPoint(entry.u,entry.d+entry.depth))
   entry.base=world(...stepPoint(entry.u,entry.d))
 }
 if(!h.resolveEntrance){
   if(h.annex)garageWing(m,h,tile,trim,accent,ground,surface)
   if(h.townStructure===3496){
     frame()
     cherryStoop(m,ground(-6.22,7.3),6.83,trim,accent)
   }
   frontYard(m,h,entry,rnd,accent,plantings,lot)
 }
 return {entry,solid,paint,opening}
}

// Cut a convex patch on the same 3 m diagonals used by WorldData.Height.
// The render-only surfacing follows the grade even on a steep cross slope.
export function terrainPatch(m,points,raise,paint,minDoubleArea=.0005){
 const us=points.map(p=>p[0]),vs=points.map(p=>p[1])
 function clip(poly,f){
  const out=[]
  let prev=poly.at(-1)
  for(const q of poly){
    const a=f(...prev),b=f(...q)
    if((a>=0)!==(b>=0))out.push([mix(prev[0],q[0],a/(a-b)),mix(prev[1],q[1],a/(a-b))])
    if(b>=0)out.push(q)
    prev=q
  }
  return out
 }
 for(let i=Math.floor(Math.min(...us)/3);i<=Math.floor(Math.max(...us)/3);i++){
  for(let j=Math.floor(Math.min(...vs)/3);j<=Math.floor(Math.max(...vs)/3);j++){
    const x=i*3,z=j*3
    let box=points
    for(let f of [a=>a-x,a=>x+3-a,(a,b)=>b-z,(a,b)=>z+3-b])box=clip(box,f)
    for(let s of [-1,1]){
      let a=clip(box,(u,v)=>s*(u+v-x-z-3))
      for(let k=2;k<a.length;k++){
        const [p,q,r]=[a[0],a[k-1],a[k]]
        let det=(q[0]-p[0])*(r[1]-p[1])-(r[0]-p[0])*(q[1]-p[1])
        if(Math.abs(det)<minDoubleArea)continue
        const v=(det<0?[p,q,r]:[p,r,q]).map(([u,v])=>[u,height(u,v)+raise,v])
        if(typeof paint==='function')paint(m,v)
        else if(paint===driveColor)surface(m,v,driveColor,([x,y,z])=>[x/5.24,z/5.24])
        else m.tri(...v,paint)
      }
    }
  }
 }
}
function apron(m,points){
 const clipped=[]
 let p=points.at(-1),a=curbGap(...p)+.045
 for(const q of points){
   const b=curbGap(...q)+.045
   if((a>0)!==(b>0)){
    const t=a/(a-b)
    clipped.push([mix(p[0],q[0],t),mix(p[1],q[1],t)])
   }
   if(b>0)clipped.push(q)
   p=q;a=b
 }
 if(clipped.length>=3)terrainPatch(m,clipped,.026,driveColor)
}
export function loopApron(m,drive){
 m.frame()
 if(drive.surface){
   if(drive.surface.shared!==undefined)return
   // Orient texture grain along each apron. Hold identical UVs across
   // every terrain diagonal and vary scale modestly between neighboring lots.
   const [x,z]=drive.worldLine[0],[u,v]=drive.worldLine[9]
   const t=Math.atan2(v-z,u-x),d=4.93+.21*(drive.surface.id%5)
   const c=Math.cos(t)/d,s=Math.sin(t)/d
   const uv=([a,,b])=>[(a-x)*c+(b-z)*s,(b-z)*c-(a-x)*s]
   for(const tri of drive.surface.triangles)terrainPatch(m,tri,.026,(mesh,pts)=>{
     const k=mesh.pos.length
     surface(mesh,pts,driveColor,uv)
     if(drive.surveyed)protectWalk(mesh.pos,k)
   })
   return
 }
 const {edges}=drive
 for(let i=1;i<edges.length;i++){
   const [x,z,dx,dz]=edges[i-1],[u,v,du,dv]=edges[i]
   const n=curbGap(u,v)<4?16:2
   for(let j=0;j<n;j++){
     const a=2*j/n-1,b=2*(j+1)/n-1
     apron(m,[[x+a*dx,z+a*dz],[u+a*du,v+a*dv],[u+b*du,v+b*dv],[x+b*dx,z+b*dz]])
   }
 }
}
function frontYard(m,h,entry,rnd,accent,plantings,lot){
 const {id,world,drive,yaw,parts}=h
 const place=(u,v,a=0)=>{
  const [x,z]=world(u,v)
  m.frame(x,height(x,z),z,yaw+a)
 }
 if(drive){
  m.frame()
  const line=drive.line
  const [ex,ez,ew]=line.at(-1)
  const extension=[...line,...Array.from({length:8},(_,j)=>[ex,ez+(j+1)*.42,ew])]
  if(drive.edges||drive.surveyed)loopApron(m,drive)
  else for(let j=1;j<extension.length;j++){
   const [x,z,r]=extension[j-1],[y,t,q]=extension[j]
   const slices=curbGap(...world(y,t))<q+1.21?12:1
   for(let k=0;k<slices;k++){
     const a=k*2/slices-1,b=(k+1)*2/slices-1
     apron(m,[world(x+a*r,z),world(y+a*q,t),world(y+b*q,t),world(x+b*r,z)])
   }
  }
  const [dx,dz,size]=line[30]
  const side=dx>0?-1:1
  const [a,v]=mailSite(h,curbGap)
  const mailYaw=drive.surveyed?Math.atan2(-drive.surface.axis[0],drive.surface.axis[1])-yaw:0
  place(a,v,mailYaw)
  const post=id%2?'#9e896c':'#776651'
  if(drive.surveyed)ruralBox(m,...world(a,v),yaw+mailYaw,accent,post)
  else if(lot)lot.postBox(m,...world(a,v),yaw,accent,post)
  else{
  m.box(0,.52,0,.127,1.37,.127,post)
  m.box(0,1.01,.156,.141,.126,.71,post)
  m.rod([0,.589,0],[0,1,.423],.049,.049,post,5)
  m.box(0,1.163,.21,.297,.241,.496,accent)
  m.rod([0,1.251,-.04],[0,1.251,.468],.15,.15,accent,10)
  m.box(0,1.195,.47,.316,.259,.036,iron)
  m.box(-.167,1.368,.224,.032,.237,.041,'#c33629')
  m.box(-.168,1.459,.288,.031,.081,.152,'#cb402f')
  }
  if(id%5===1&&(!drive.surveyed||!onFrontage(...world(dx-side*(size+.63),v-1.15),.91))&&curbGap(...world(dx-side*(size+.63),v-1.15))>1.05&&!sidewalk(...world(dx-side*(size+.63),v-1.15),.64)){
   place(dx-side*(size+.63),v-1.15,.13)
   const blue=id%3?'#374b51':'#36503e'
   if(lot){
     const dark='#222e31',edge=id%3?'#4c6167':'#3f5848'
     for(let s of [-1,1]){
       const q=[[-.253,.064,s*.287],[.253,.064,s*.287],[.306,.896,s*.352],[-.306,.896,s*.352]]
       if(s<0)q.reverse()
       m.quad(...q,blue)
       const t=[[s*.253,.064,.287],[s*.253,.064,-.287],[s*.306,.896,-.352],[s*.306,.896,.352]]
       if(s<0)t.reverse()
       m.quad(...t,blue)
       m.box(s*.207,.964,-.38,.052,.08,.198,dark)
       m.box(s*.217,.996,0,.048,.053,.63,edge)
       for(let i=0;i<2;i++){
          const u=s*(.18+i*.05)
          m.rod([u*.81,.115,.292],[u,.883,.355],.015,.017,edge,5)
       }
     }
     m.box(0,.893,0,.641,.059,.758,edge)
     m.rod([-.273,.97,-.458],[.273,.97,-.458],.032,.032,dark)
     m.box(0,.969,.354,.267,.039,.132,edge)
     m.box(0,.633,.342,.215,.113,.015,'#e6d9bf')
     for(let i=0;i<3;i++)m.box(0,.6+.031*i,.354,.16,.014,.01,blue)
   }else m.box(0,.481,0,.613,.94,.709,blue)
   m.box(0,.961,0,.666,.068,.75,'#28363a')
   for(let j of [-1,1])m.rod([.264*j,.097,-.248],[.37*j,.097,-.248],.116,.116,iron,10)
  }
  if(drive.surface?.walk){
    const walk=drive.surface.walk,[sx,sz]=entry.step||world(entry.u,entry.d+entry.depth)
    if(Math.hypot(sx-walk.step[0],sz-walk.step[1])>.005)throw Error('Check stairs at lot '+id)
    m.frame()
    if(!drive.surveyed)for(const tri of walk.triangles){
      terrainPatch(m,tri,.036,(mesh,pts)=>surface(mesh,pts,-17,([x,y,z])=>[x/3.4,z/3.4]))
    }
    for(let j=0;j<walk.ring.length;j++){
      const a=walk.ring[j],b=walk.ring[(j+1)%walk.ring.length]
      const pt=(p,d)=>[p[0],height(...p)+d,p[1]]
      m.quad(pt(a,-.039),pt(a,.036),pt(b,.036),pt(b,-.039),'#857f77')
    }
  }else{
    // Narrow cast-concrete walk runs outward, then curves to the driveway.
    const first=line.findIndex(([,z])=>z>entry.d+5.8)
    const point=line[first>0?Math.min(first,28):25]
    const [end,z1,r]=point,start=entry.u,z0=entry.d+1.05
    const dest=end+Math.sign(start-end)*Math.max(0,r-.34)
    let last
    m.frame()
    const n=Math.ceil((Math.abs(dest-start)+Math.abs(z1-z0))/.97)
    for(let j=0;j<=n;j++){
     const t=j/n,a=mix(start,dest,t*t),b=mix(z0,z1,1-(1-t)**2)
     const theta=Math.atan2((z1-z0)*(1-t),(dest-start)*t)
     const u=Math.sin(theta)*.544,v=-Math.cos(theta)*.544
     const pair=[world(a+u,b+v),world(a-u,b-v)]
     if(last){
      const piece=[last[0],pair[0],pair[1],last[1]]
      terrainPatch(m,piece,.036,j%3===0?'#aaa398':'#b7b1a4')
     }
     last=pair
    }
  }
 }
 if(h.townStructure===4571)return eastHedge(m,h,plantings,lot)
 // Keep front hedges as instanced plants so they can use the same fine
 // alpha edges and contact shading as understory outside the lot.
 for(let j=0;j<10;j++){
   // Keep planting across both wings of the narrow entry projection.
   // PWALK 2456 curves back along the left half of the facade.
   const framed=h.townStructure===4592
   if(framed&&j===0)continue // The walk starts at the left corner.
   const [l,,r,b]=framed?parts[0]:[entry.l,0,entry.r,entry.d]
   const p=l+.6+j*(r-l-1.2)/9
   const [u,v]=wallPoint(entry.side,p,b+(framed?.794+rnd()*.18:1.24+rnd()*.61))
   if(Math.abs(p-entry.u)<1.61||drive?.wing&&!drive.side&&Math.abs(u-drive.u)<drive.width*.5+.62||
     parts.some(([l,t,r,b])=>u>l-.56&&u<r+.56&&v>t-.36&&v<b+.35))continue
   const [x,z]=world(u,v),a=yaw+(rnd()-.5)*.63
   const size=.51+rnd()*.48
   if(lot&&(!framed||p>entry.u))lot.border(m,h,u,v,j)
   if(curbGap(x,z)<1.12||drive?.surveyed&&onFrontage(x,z,.73))continue
   plantings.push([6+(id+j%2)%3,x,height(x,z)-.075,z,a,
       size*.253,.092*size+.01,size*.186])
 }
}
