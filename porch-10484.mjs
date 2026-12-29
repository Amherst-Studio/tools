// Street-facing joinery on the existing surveyed shell. The first two
// ridges fit the scan. The awning, openings, colours and sash angle are
// interpreted from the facade, not measurements from the point cloud.
import {random} from '../src/geo.js'
import {plantingKit} from './bed-plants.mjs'
import {pane} from './loop-detail.mjs'

export function hasPorch(h){
 if(h.record!=='116301_904308')return false
 const [main,,,porch]=h.parts
 if(h.styleId!==1406||h.parts.length!==4||main[4]!==1||main[3]!==porch[1]||
    porch[0]!==-2.49||porch[2]!==1.69||porch[3]!==7.12||main[5]!==-1.36)
   throw Error('Review surveyed porch registration')
 return true
}

const post='#655646',wood='#786652',edge='#50473f',trim='#e1dbcf',glass='#43515a'
export function entranceAt(h){
 const [l,d,r,end]=h.parts[3]
 return {i:0,side:0,l,d,r,u:h.parts[0][5],depth:end-d}
}

// Thin, lapped cedar boards. Split courses at both eaves so the short
// ends follow the measured gable, including its asymmetric rake.
export function siding(m,start,end,base,wall,elevation){
 const a=elevation(start),b=elevation(end),high=Math.max(a,b)
 const shades=['#957e67','#a1876d','#98826e','#998169','#9e856b']
 for(let j=0,y=base;y<high;j++,y=base+j*.162){
   const top=Math.min(high,y+.162)
   const reach=t=>start+(end-start)*(t-a)/(b-a)
   const left=t=>t>a?reach(t):start,right=t=>t>b?reach(t):end
   const lip=y+Math.min(.021,(top-y)/2)
   const A=[left(lip),lip,wall+.023],B=[right(lip),lip,wall+.023]
   const C=[right(top),top,wall],D=[left(top),top,wall]
   const shade=shades[j%shades.length]
   m.tri(A,B,C,shade)
   if(C[0]-D[0]>.0001)m.tri(C,D,A,shade)
   m.quad([left(y),y,wall],[right(y),y,wall],B,A,'#594739')
 }
}

function pair(m,x,v,sill,w,height,arch=0){
 const z=v+.067,l=x-w/2,r=x+w/2,h=sill+height
 const board=(a,b,width,dy)=>m.box(a,b,z,width,dy,.093,trim)
 m.box(x,sill+height/2,v+.034,w,height,.025,'#333633')
 for(const u of [l,x,r])board(u,sill+height/2,.068,height)
 board(x,sill,w+.15,.085)
 board(x,h,w+.065,.073)
 const width=w/2-.069
 pane(m,x-w/4,sill+height/2,z+.005,width,height-.075)
 if(!arch){
   pane(m,x+w/4,sill+height/2,z+.005,width,height-.075)
   return
 }
 // Segmental fanlight above an outward-opening right casement.
 const arc=t=>[x+w*.5*Math.cos(t),h+arch*Math.sin(t),z+.016]
 for(let j=0;j<16;j++){
   const a=arc(j*Math.PI/16),b=arc((j+1)*Math.PI/16)
   m.tri([x,h,z+.016],a,b,glass)
   m.rod(a,b,.048,.048,trim,6)
 }
 const angle=25*Math.PI/180
 const sash=(t,y)=>[r-.036-t*Math.cos(angle),y,z+.043+t*Math.sin(angle)]
 const corners=[sash(width,sill+.04),sash(0,sill+.04),sash(0,h-.04),sash(width,h-.04)]
 m.quad(...corners,'#506067')
 for(let i=0;i<4;i++)m.rod(corners[i],corners[(i+1)%4],.042,.042,trim,4)
}

export function porchFront(m,h,entry,ground,surface){
 const [main,wing,side,porch]=h.parts
 const {u,d}=entry,[l,,r,end,,,peak,pitch]=porch
 const floor=ground(u,end)+.405,front=end+.18,back=d-.04
 m.frame(h.x,h.base,h.z,h.yaw)
 pair(m,u,d,main[6]-3.30,1.8,1.13,.35)
 pair(m,main[0]+1.12,d,.94,1.52,1.28)
 pair(m,.46,d,.98,1.3,1.23)
 pair(m,2.98,d,.86,1.42,1.12)
 for(const p of [wing,side])pair(m,(p[0]+p[2])/2,p[3],.92,1.54,1.23)

 // The low survey return is a canopy. Start on the main wall, pitch
 // away from the wall and leave the front and sides open to the steps.
 const y=v=>peak-(v-d)*pitch
 const a=l-.19,b=r+.19,z=end-.18
 surface(m,[[a,y(front),front],[b,y(front),front],[b,y(back),back],[a,y(back),back]],
    -1,([x,_,v])=>[(.5+(x-u)/18.8)*.25,(2.476-(v-back)*.075)*.25])
 m.box((a+b)/2,y(front)-.09,front-.05,b-a,.18,.118,post)
 m.box((a+b)/2,y(front)-.025,front+.012,b-a+.04,.067,.074,edge)
 m.box((l+r)/2,y(z)-.18,z,r-l,.25,.173,post)
 for(const x of [a+.05,b-.05]){
   m.rod([x,y(back)-.075,back],[x,y(front)-.075,front],.115,.115,wood,4)
 }
 const landing=end-.56
 m.box((l+r)/2,floor-.28,(d+landing)/2,r-l,.52,landing-d,edge)
 for(let j=0;j<11;j++){
   const run=(landing-d)/11
   m.box((l+r)/2,floor-.025,d+(j+.5)*run,r-l+.065,.05,run-.006,wood)
 }
 for(const x of [l+.11,r-.11]){
   m.box(x,floor-.285,(landing+end)/2,.32,.53,end-landing,post)
   m.box(x,(y(z)-.22+floor)/2,z,.15,y(z)-.22-floor,.15,post)
   m.box(x,floor-.02,(landing+end)/2,.35,.05,end-landing,wood)
 }
 for(let j=0;j<2;j++){
   const v=landing+.14+j*.28,top=floor-.135*(j+1)
   m.box(u,top-.19,v,1.64,.35,.28,post)
   m.box(u,top-.019,v,1.70,.038,.313,'#95836d')
 }
 // Recessed timber door, kick plate and a small wall lantern.
 const door=(x,y,w,dy,depth,color)=>m.box(u+x,floor+y,d+depth,w,dy,.048,color)
 door(0,1.06,1.18,2.12,.055,edge)
 door(0,1.03,.99,2.06,.088,wood)
 door(0,1.29,.79,1.26,.121,'#493c30')
 door(0,.09,.92,.105,.121,post)
 door(.374,.92,.057,.21,.144,'#b29658')
 m.ball(u+.374,floor+.92,d+.19,.05,.05,.055,'#b59a5f')
 door(-.86,1.6,.17,.33,.111,edge)
 door(-.86,1.6,.114,.21,.154,'#e7d7af')

 // Only the exposed edge of the surveyed side deck is outside the
 // existing wing. Keep the original three enclosed volumes intact.
 const outer=-9.09,wall=side[0],start=.32,stop=4.03
 const deckY=ground(outer,stop)+.55
 m.box((outer+wall)/2,deckY-.32,(stop+start)/2,wall-outer,.6,stop-start,edge)
 m.box((outer+wall)/2,deckY-.03,(stop+start)/2,wall-outer+.09,.065,stop-start+.05,wood)
 for(const x of [outer,wall])
   for(const v of [start,stop])m.box(x,deckY+.5,v,.104,1.04,.104,wood)
 for(const y of [.12,.95]){
   m.box(outer,deckY+y,(start+stop)/2,.13,.09,stop-start,wood)
   for(const v of [start,stop])m.box((outer+wall)/2,deckY+y,v,wall-outer,.09,.13,wood)
 }
 for(let i=1;i<23;i++)m.box(outer,deckY+.52,start+i*(stop-start)/23,.05,.8,.05,wood)
 for(let i=1;i<7;i++)m.box(outer+i*(wall-outer)/7,deckY+.52,stop,.05,.8,.05,wood)

 const {hosta}=plantingKit(random(h.id),15)
 for(const [x,v,radius] of [[-4.92,5.51,.55],[-4.1,5.45,.71],[-3.3,5.56,.48],
                            [-2.94,6.15,.52],[-2.85,6.79,.35],[.21,6.97,.41],[.98,7.04,.45]])
   hosta(m,...h.world(x,v),radius,false)
}
