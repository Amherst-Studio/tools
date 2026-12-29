// Update the signed post-Gables packet. Re-exporting all nine houses with
// cherry.mjs would undo later surveyed edits, including the neighboring lot.
// From the street photo: three capped upstairs sashes, berry shutters, open
// porch, large arched right bay, chimney and two garage bays. Trim dimensions,
// the shadow inside the right bay and occluded details are interpretations.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {Model} from '../../../src/models.js'
import {pane} from '../../loop-detail.mjs'
import survey from '../../../src/loop-roofs.json' with {type:'json'}

const sha=b=>createHash('sha256').update(b).digest('hex')
const trim='#f1f1ed',lap='#d9dce0',shadow='#aab1bd',berry='#542938',deep='#351c2b'
const dark='#474855',brick='#ff00ff',slab='#958f88'
export const first=161214,count=2738
const site=Object.values(survey).flat().find(q=>q.x===742.5)
export function facade(){
 const {x,z,base,yaw,parts}=site
 assert.equal(site.record,'117181_905945')
 const [[left,back,right,wall,,peak,ridge,slope],[garage],[,,,edge]]=parts
 const m=new Model()
 m.frame(x,base,z,yaw)
 const box=(...args)=>m.box(...args)
 function panel(u,y,v,w,h,color){
   m.quad([u-w/2,y-h/2,v],[u+w/2,y-h/2,v],[u+w/2,y+h/2,v],[u-w/2,y+h/2,v],color)
 }
 function slate(q){
   for(const i of [0,1,2,2,3,0]){
     const [u,y,v]=q[i]
     m.pos.push(...m.point(u,y,v))
     m.col.push(-10,u/5.68,v/6.42)
   }
 }
 function sash(u,y,v,w,h,shutters=false){
   box(u,y,v+.045,w+.16,h+.16,.12,trim)
   pane(m,u,y,v+.112,w,h)
   panel(u,y,v+.122,w,.055,trim)
   for(const s of [-1,1]){
     panel(u+s*w/6,y,v+.12,.021,h,trim)
     panel(u,y+s*h/4,v+.121,w,.021,trim)
     if(!shutters)continue
     const a=u+s*(w/2+.29)
     box(a,y,v+.049,.367,h+.16,.113,berry)
     for(const d of [-1,1]){
       panel(a,y+d*h*.252,v+.108,.29,h*.42,deep)
       panel(a,y+d*h*.252,v+.112,.247,h*.38,berry)
     }
   }
   panel(u,y-h/2-.067,v+.125,w+.24,.092,'#cbced2')
 }
 function pediment(u,y,v,r,h,d){
   m.tri([u-r,y,v],[u+r,y,v],[u,y+h,v],lap)
   for(const s of [-1,1]){
     const a=[u,y+h+.04,v+.13],b=[u+s*r,y+.04,v+.13]
     const c=[b[0],b[1],v-d],e=[u,a[1],v-d]
     slate(s>0?[a,b,c,e]:[b,a,e,c])
     m.rod(b,a,.094,.094,trim,4)
   }
 }
 // Recessed porch. The outside edge of the plinth and the two steps retain
 // the original walk axis. Keep the broad front landing within the old span.
 const deck=1.03,bay=5.66,mid=(bay+right)/2
 const eave=ridge-(wall-peak)*slope
 panel(3.99,(eave+deck)/2,wall,13.5,eave-deck,lap)
 for(const u of [left+.075,right-.075])box(u,4,wall+.035,.15,5.97,.13,trim)
 // Thin shadow lines continue behind shutters, ending at the corner boards.
 const course='#bfc6cf'
 for(let k=1;k<=34;k++)panel(3.99,1.045+.17*k,wall+.007,13.49,.018,course)
 for(const u of [-.45,3.99,8.43]){
   sash(u,5.685,wall,1.02,1.49,true)
   pediment(u,6.51,wall+.467,.93,.475,.95)
   panel(u,6.486,wall+.471,1.866,.084,trim)
   m.quad([u-.93,6.449,wall],[u+.93,6.449,wall],[u+.93,6.449,wall+.477],[u-.93,6.449,wall+.477],shadow)
 }
 box(-1.69,9.59,-.82,.91,2.14,.84,brick)
 box(-1.69,10.59,-.82,1.045,.132,1.018,'#96604f')
 box(-1.69,10.71,-.82,1.11,.125,1.08,slab)
 box(-1.69,10.85,-.82,.476,.165,.387,deep)

 // Two doors within the original garage opening. Dark jamb and soffit
 // behind the open right leaf, bounded by the existing collision shell.
 const g=(left+garage)/2
 panel(g,2.185,wall,left-garage,3.31,lap)
 for(let k=1;k<=19;k++)panel(g,.525+.17*k,wall+.007,left-garage-.01,.018,course)
 panel(g,-.46,wall,left-garage,2,slab)
 for(const u of [garage+.08,left-.08])box(u,2.05,wall+.04,.16,3.57,.12,trim)
 for(const u of [-9.01,-6.01]){
   box(u,1.68,wall+.04,2.91,2.55,.125,trim)
   panel(u,1.68,wall+.109,2.69,2.34,'#29262a')
   if(u< -7){
     for(let i=0;i<4;i++){
       const y=.81+.576*i
       panel(u,y,wall+.12,2.65,.565,'#dae0e4')
       for(let j=-1;j<=1;j++){
         panel(u+.865*j,y,wall+.125,.73,.416,shadow)
         panel(u+.865*j,y,wall+.133,.69,.37,trim)
       }
     }
   }else{
     panel(u,1.69,wall+.12,2.39,2.29,'#1c1b21')
     panel(u,2.79,wall+.125,2.68,.126,shadow)
     for(const s of [-1,1])panel(u+s*1.25,1.65,wall+.134,.095,2.24,dark)
   }
 }
 box(-3.79,1.64,wall+.035,1.083,2.29,.12,trim)
 panel(-3.79,1.64,wall+.115,.866,2.11,'#59575b')
 sash(-3.79,2.015,wall+.11,.596,.951)

 // Front landing and square wood balustrade.
 box(3.99,.275,4.90,13.5,1.41,2.56,slab)
 box((left+bay)/2,deck-.065,4.92,bay-left,.13,2.637,'#d2d0cd')
 for(let i=0;i<2;i++)box(3.99,.693-i*.093,edge+.157+i*.3,1.82,.43,.31,'#bbb8b7')
 const post=(u,v)=>{
   box(u,2.252,v,.159,2.48,.159,trim)
   if(u!==.21)box(u,1.13,v,.236,.186,.236,trim)
 }
 for(const u of [-2.64,.21,3.02,4.96])post(u,6.02)
 function rail(a,b,v){
   for(const y of [1.152,1.942])box((a+b)/2,y,v,b-a,.087,.115,trim)
   const n=Math.floor((b-a)/.161)
   for(let k=1;k<n;k++){
     const u=a+(b-a)*k/n
     panel(u,1.55,v+.024,.048,.727,trim)
     m.quad([u+.024,1.186,v+.024],[u+.024,1.186,v-.024],[u+.024,1.914,v-.024],[u+.024,1.914,v+.024],shadow)
   }
 }
 rail(-2.64,.21,6.02);rail(.21,3.02,6.02)
 for(const u of [.918,2.056])sash(u,2.225,wall,.954,1.579)
 box(3.99,2.155,wall+.045,1.87,2.25,.154,trim)
 panel(3.99,2.106,wall+.138,1.043,2.15,'#503531')
 for(const s of [-1,1]){
   pane(m,3.99+s*.715,2.264,wall+.148,.249,1.64)
   for(let j=0;j<3;j++)panel(3.99+s*.715,1.86+j*.404,wall+.155,.249,.025,trim)
   for(const y of [1.545,2.567])panel(3.99+s*.229,y,wall+.15,.369,.84,'#674840')
 }
 box(4.401,2.004,wall+.187,.063,.132,.054,'#c7a57a')
 // Shed roof against the main wall with a projecting gable at the right.
 const end=edge+.262,top=4.487,low=3.578
 const width=(right-bay)/2+.22
 slate([[left-.21,top,wall],[left-.21,low,end],[mid-width,low,end],[mid-width,top,wall]])
 box((left-.21+mid-width)/2,3.49,end-.06,mid-width-left+.21,.178,.168,trim)
 box((left+bay)/2,3.4,4.92,bay-left,.135,2.67,'#bcc0c8')
 m.tri([left-.21,low,wall],[left-.21,low,end],[left-.21,top,wall],lap)
 box(mid,2.283,4.901,right-bay,2.61,2.558,lap)
 // Close the projecting gable between the return wall and the drip edge.
 box(mid,3.586,4.911,width*2,.094,2.721,trim)
 for(let i=1;i<=3;i++)panel(mid,3.58+i*.16,edge+.072,5.93-i*.95,.018,course)
 pediment(mid,3.57,edge+.063,width,.943,2.682)
 for(let i=1;i<=12;i++){
   const y=1.07+.184*i
   panel(mid,y,edge+.007,right-bay-.01,.018,course)
   m.quad([right+.007,y,edge],[right+.007,y,wall],[right+.007,y+.018,wall],[right+.007,y+.018,edge],course)
 }
 for(const u of [bay+.095,right-.095])box(u,2.31,edge+.044,.177,2.53,.113,trim)
 for(const s of [-1,1]){
   sash(mid+s*1.22,2.11,edge,.614,1.82)
   box(mid+s*1.849,2.11,edge+.041,.369,1.984,.107,berry)
 }
 sash(mid,2.11,edge,1.611,1.82)
 for(let i=0;i<16;i++){
   const arc=(j,r)=>[mid+Math.cos(j*Math.PI/16)*r,3.128+Math.sin(j*Math.PI/16)*r,edge+.125]
   const a=arc(i,.76),b=arc(i+1,.76)
   m.tri([mid,3.128,edge+.125],a,b,'#ffff00')
   m.quad(a,arc(i,.855),arc(i+1,.855),b,trim)
   if(i%4===0&&i>0)m.rod([mid,3.128,edge+.15],a,.023,.023,trim,4)
 }
 // Right end wall, two plain columns of sash windows and a gable vent.
 m.frame(x,base,z,yaw-Math.PI/2)
 panel(-peak,(eave+.38)/2,right,wall-back,eave-.38,lap)
 panel(-peak,-.88,right,wall-back,2.52,slab)
 m.tri([-wall,eave,right],[-back,eave,right],[-peak,ridge,right],lap)
 for(let k=1;k<=54;k++){
   const y=.38+.17*k
   panel(-peak,y,right+.007,Math.min(wall-back-.01,2*(ridge-y-.01)/slope),.018,course)
 }
 for(const u of [-1.59,2.68]){
   sash(u,1.977,right,.86,1.377)
   sash(u,5.612,right,.86,1.377)
 }
 panel(-peak,8.27,right+.03,.558,.712,trim)
 for(let k=-3;k<=3;k++)panel(-peak,8.27+k*.08,right+.04,.426,.037,shadow)
 for(const u of [-wall+.069,-back-.069])box(u,3.67,right+.017,.142,6.61,.14,trim)
 return m
}

// BendHouses and Stroll transfer faces by index. Reuse the original front,
// right, garage-front and porch ranges exactly, leaving the measured roofs,
// rear, deck, driveway, neighboring lots and every packet offset in place.
export function revise(original){
 assert.equal(sha(original),'9110369b74845f2a75c427f77a11b433cf2b12895f2bb8f2544f679a93cb5b9b')
 const packet=Buffer.from(original),start=76+36*first,tags=start+(packet.length-76)/2
 const m=facade(),pos=Buffer.from(Float32Array.from(m.pos).buffer),col=Buffer.from(Float32Array.from(m.col).buffer)
 const spans=[[0,442],[1084,1460],[1952,count]]
 assert.equal(pos.length,36*spans.reduce((n,[a,b])=>n+b-a,0))
 assert.equal(pos.length,col.length)
 let cursor=0
 for(const [a,b] of spans){
   const next=cursor+36*(b-a)
   pos.copy(packet,start+a*36,cursor,next)
   col.copy(packet,tags+a*36,cursor,next)
   cursor=next
 }
 // Convert the other elevations from blue to off-white. Preserve UVs for
 // the main and garage shingles on the original slopes.
 const swatch=Buffer.from(Float32Array.from(m.col.slice(0,9)).buffer) // first wall is lap
 for(const [a,b] of [[442,592],[1460,1744]]){
   for(let i=a;i<b;i++)if(packet.readFloatLE(tags+36*i)===-1)
     swatch.copy(packet,tags+36*i)
 }
 return packet
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const [, ,input,output]=process.argv
 assert(input&&output,'Pass the pinned Cherry.bytes and a new output file')
 const data=revise(readFileSync(input))
 writeFileSync(output,data,{flag:'wx'})
 console.log('Cherry 4579',sha(data))
}
