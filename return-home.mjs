import {loopSites} from './loop-sites.mjs'
import {frontGarden,driveBasket,postBox,cycle} from './door-yard.mjs'
import {pane} from './loop-detail.mjs'
// The front elevation is interpreted from the publicly visible exterior.
// No image data is used as texture or geometry. Local +z faces the street.
import {planFor} from './home-plan.mjs'
import {random} from '../src/geo.js'
export function returnHome(m,entry){
 const [,x,y,z,a]=entry,r=random(175),pick=l=>l[Math.floor(r()*l.length)]
 const {left:L,right:R,back:B,front:F,porch:P,outer:G,inner:I,rear:K,garage:J,door:C,edge,bay,rearBay,sashOrigin,sashV,rearSillClearance}=planFor(x,z,a)
 const h=loopSites.get([x,z].join())
 const [main,wing,porch]=h.parts
 const white='#f5efdf',shade='#d8cfbc',wine='#793442',panel='#5c2733',lead='#423a36',glass='#283a46'
 const home=()=>m.frame(x,y,z,a)
 const box=(...args)=>m.box(...args)
 home()
 function siding(l,b,w,d,base,eaves,headCourses=0){
   const u=l+w/2,v=b+d/2
   box(u,base-.893,v,w+.055,1.8,d+.055,'#8b8071')
   box(u,(base+eaves)/2,v,w,eaves-base,d,'#cabb9f')
   // For the measured main eave fit, absorb the change in the top six
   // boards only. Keep all 39 courses and their original colour draws.
   for(let i=0,e=base;e<eaves-.05;i++){
     const dy=headCourses&&i>=headCourses-6?(eaves-e)/(headCourses-i):Math.min(.15,eaves-e)
     for(const s of [-1,1]){
       const tint=pick(['#e0cda9','#e5d4af','#e2d2ac','#e0cfac'])
       box(u,e+dy/2,v+s*(d/2+.011),w,dy-.01,.04,tint)
       box(u+s*(w/2+.011),e+dy/2,v,.04,dy-.01,d,tint)
     }
     e+=dy
   }
   for(let side of [-1,1])for(let end of [-1,1])
     box(u+side*(w/2-.05),(base+eaves)/2,v+end*(d/2-.045),.206,eaves-base,.206,white)
 }
 // Real ridge offsets give unequal overhang runs. Keep the planes
 // continuous beneath the ridge cap, with a short closed return at each end.
 function roof(l,b,w,d,part,head,courses){
   const [,,,,,mid,top,pitch]=part
   const ht=v=>top-pitch*Math.abs(v-mid)
   const u0=l-.39,u1=l+w+.39
   for(const s of [-1,1]){
     const v=s===1?b+d:b,end=v+s*.36,eave=ht(end)
     const pos=(u,t,drop=0)=>[u,ht(t)-drop,t]
     const face=[pos(u0,end),pos(u1,end),pos(u1,mid),pos(u0,mid)]
     if(s<0)face.reverse()
     // The top edge of this scanned slate sheet includes a bright metal cap.
     // Keep the same physical scale across all four pitches without crossing
     // the cap or wrapping V, even on the longest 5.98 m slope.
     for(let k of [0,1,2,2,3,0]){
       const [u,y,v]=face[k]
       m.pos.push(...m.point(u,y,v))
       m.col.push(-10,u/5.68,.03+(Math.abs(end-mid)-Math.abs(v-mid))*Math.hypot(1,pitch)/6.88)
     }
     box(l+w/2,eave-.091,end,w+.69,.18,.094,white)
     box(l+w/2,eave-.166,v+.18*s,w+.61,.041,.39,shade)
     box(l+w/2,eave-.024,end+.077*s,w+.71,.108,.084,'#c8c0ac')
     for(let i=0;i<=Math.ceil(w/1.48);i++)box(l+i*w/Math.ceil(w/1.48),eave-.03,end+.125*s,.04,.128,.025,white)
     for(const side of [-1,1]){
       const u=side===1?l+w:l,a=u+side*.032
       const low=Math.min(ht(v)-.23,head-.026)
       const q=[pos(a,v),pos(a,mid),[a,low,mid],[a,low,v]]
       if(s*side>0)q.reverse()
       m.quad(...q,'#deccaa')
       const outer=side===1?u1:u0
       m.rod(pos(outer,end,.086),pos(outer,mid,.086),.112,.112,white,4)
       m.rod(pos(outer+.062*side,end,.01),pos(outer+.062*side,mid,.01),.046,.046,shade,4)
     }
   }
   // One uninterrupted course on each gable end. Cut both ends at the
   // shingle planes and stop at the wall below the shorter pitch.
   for(let j=0;j<courses;j++){
     const g=top-(j+1)*(top-head)/(courses+1)
     const run=(top-g-.023)/pitch
     const rear=Math.max(b,mid-run),front=Math.min(b+d,mid+run)
     for(const side of [-1,1]){
       const u=side===1?l+w:l
       box(u+.044*side,g,(rear+front)/2,.029,.024,front-rear,'#b5a68e')
     }
   }
   box(l+w/2,top+.004,mid,w+.74,.077,.18,lead)
 }
 function sash(u,h,v,shutters=true,rise=0){
   const floor=m.pos.length
   if(h>4)h=4.862
   box(u,h,v+.06,1.22,1.74,.117,white)
   box(u,h,v+.127,1.067,1.59,.058,glass)
   pane(m,u,h,v+.163,1.067,1.59)
   for(let s of [-1,1]){
     if(shutters){
       const k=u+.852*s
       box(k,h,v+.065,.415,1.77,.126,wine)
       for(let j of [-1,1]){
         box(k,h+j*.411,v+.137,.33,.707,.026,panel)
         for(let i=-4;i<=4;i++)box(k,h+j*.411+i*.076,v+.159,.34,.046,.027,wine)
       }
     }
     box(u+s*.425,h,v+.172,.15,1.57,.014,pick(['#81736a','#89817b','#767b79']))
     box(u+s*.179,h,v+.187,.032,1.58,.03,shade)
     box(u,h+s*.392,v+.187,1.05,.032,.027,shade)
   }
   box(u,h,v+.193,1.11,.061,.056,white)
   box(u,h-.914,v+.134,1.355,.105,.303,shade)
   box(u,h+.89,v+.063,1.28,.093,.18,white)
   // Window heads below the soffit. Scale sash, sill and shutters together.
   if(h>4)for(let i=floor+1;i<m.pos.length;i+=3)m.pos[i]=y+h+rise+(m.pos[i]-y-h)*.815
 }
 // Include the 58 mm corner trim projection and 10 mm of clearance.
 const mainHead=main[6]-(F+.058-main[5])*main[7]-.01
 siding(L,B,R-L,F-B,.22,mainHead,39)
 roof(L,B,R-L,F-B,main,mainHead,19)
 // The off-centre ridge leaves the rear soffit 20 mm above the wall.
 // Close that reveal with a frieze tucked behind the corner boards.
 const rearEave=main[6]-(main[5]-B+.36)*main[7]
 box((L+R)/2,rearEave-.2065,B-.013,R-L+.072,.105,.06,white)
 // Keep all 25 courses below the street pitch, including the corner trim.
 const wallHead=Math.min(3.31,wing[6]-(J+.058-wing[5])*wing[7]-.01)
 siding(G,K,I-G,J-K,-.38,wallHead)
 roof(G,K,I-G,J-K,wing,wallHead,20)
 // Lower connector, with a shed return tucked under the west gable.
 siding(edge,.24,L-edge,F-.24,.22,3.534)
 for(let i=0;i<15;i++){
   const v=.17+i*.305
   const at=(u,d)=>[u,3.49+.147*d,d]
   m.quad(at(edge-.14,v),at(edge-.14,v+.309),at(L+.08,v+.309),at(L+.08,v),'#4b423d')
 }
 m.rod([edge-.14,3.48,.24],[edge-.14,4.17,F],.096,.096,white,5)
 sash((edge+L)*.5,1.978,F,false)
 for(let j=-2;j<=2;j++){
   const u=C+j*2.67
   if(j)sash(u,1.986,F)
   sash(u,5.263,F)
 }
 // Gable ends, attic vents and a rain gutter.
 for(const s of [-1,1]){
   home()
   const p=m.point(s<0?L:R,0,(B+F)*.5)
   m.frame(...p,a-s*Math.PI/2)
   for(let k of [-1,1])for(let level of [1.98,5.25])if((s>0&&k===1)||(s<0&&level>4)){
     // Infer vertical placement from the shingle clearance at the outer
     // corner of the 1.355 m sill. Keep pane dimensions and UV IDs.
     const rearV=(B+F)/2-2.34-1.355/2
     const pitchTop=wing[6]-Math.abs(rearV-wing[5])*wing[7]
     const rise=s<0&&k<0?Math.max(0,pitchTop+rearSillClearance+.9665*.815-4.862):0
     sash(k*2.34,level,0,false,rise)
   }
   for(let j=0;j<9;j++)box(0,7.03+j*.081,.032,.72,.057,.096,shade)
   home()
   for(const j of [-1,1]){
     if(s<0&&j===-1)continue
     const u=s<0?L:R,v=j===1?F:B
     const start=j===1?3.89:0
     box(u,(start+5.39)*.5,v+.103*j,.097,5.41-start,.108,white)
     m.rod([u,5.38,v+.103*j],[u,5.55,v+.43*j],.067,.067,white,6)
   }
 }
 home()
 m.frame(...m.point(C,0,B),a+Math.PI)
 for(let i=-2;i<=2;i++)for(let h of [1.99,5.27])if(i||h>3)sash(i*2.67,h,0,false)
 // Glazed double garden doors. Align with the opening in the rear rail.
 box(0,1.478,.116,2.18,2.311,.174,white)
 box(0,2.701,.215,2.47,.143,.385,shade)
 for(let j of [-1,1]){
   let mid=.515*j
   box(mid,1.457,.209,.997,2.182,.112,'#ccc7b3')
   pane(m,mid,1.536,.275,.889,1.884)
   for(let i=-2;i<=2;i++)box(mid,1.536+i*.319,.302,.891,.035,.033,white)
   for(let k of [-1,1])box(mid+k*.153,1.536,.302,.03,1.88,.032,white)
   box(.097*j,1.306,.345,.054,.235,.087,lead)
   box(1.346*j,2.049,.158,.129,.405,.217,lead)
   box(1.346*j,2.049,.278,.094,.328,.084,'#fff1c0')
 }
 home()
 m.frame(...m.point(sashOrigin,0,sashV),a+Math.PI/2)
 for(let i of [-1,1])sash(i*1.97,1.366,sashOrigin-G,false)
 home()
 m.frame(...m.point(rearBay,0,K),a+Math.PI)
 for(let i of [-1,1])sash(i*1.83,1.593,0,false)
 home()
 // Narrow second vertical band about .65 m off the gable, around
 // v=-2.1. Interpret as a masonry stack. Cap and flues are artistic.
 box(R+.304,2.54,-2.14,.708,5.63,1.87,'#ff00ff')
 box(R+.253,6.91,-2.14,.623,4.91,.978,'#ff00ff')
 for(let j=0;j<5;j++)box(R+.279,5.37+.106*j,-2.14,.672,.113,1.84-j*.179,'#ff00ff')
 box(R+.25,9.362,-2.14,.748,.15,1.136,'#846f5b')
 box(R+.25,9.46,-2.14,.812,.092,1.217,'#ad9a86')
 for(let v of [-2.41,-1.87]){
   box(R+.25,9.601,v,.32,.23,.308,'#ac7050')
   box(R+.25,9.722,v,.247,.029,.227,'#433839')
 }
 box(bay,.94,J+.06,5.23,2.81,.191,white)
 box(bay,.831,J+.17,5.04,2.594,.077,lead)
 for(let k=0;k<5;k++){
   let h=-.208+k*.513
   box(bay,h,J+.223,4.987,.487,.077,shade)
   for(let i=0;i<6;i++){
     const u=bay+(i-2.5)*.82
     box(u,h,J+.28,.752,.346,.053,white)
     box(u,h,J+.313,.66,.258,.018,k===4?glass:'#dbd7c8')
   }
 }
 // A dark weather seal meets the sloping apron below the lower panel.
 box(bay,-.55,J+.21,4.986,.237,.051,lead)
 // Covered gallery and recessed central entrance.
 const width=R-edge,mid=(R+edge)*.5
 box(mid,-.414,(P+F)/2,width,1.41,P-F,'#85715e')
 for(let j=0;j<16;j++)box(mid,.307,F+.074+j*.148,width,.065,.144,'#ac947e')
 box(mid,.22,P,width,.22,.14,white)
 const sill=porch[6]-(P+.34-porch[5])*porch[7]
 box(mid,sill-.123,(F+P)/2,width+.57,.091,2.94,'#c6bba8')
 for(let i=0;i<15;i++)box(mid,sill-.164,F+.18*i,width+.36,.018,.021,'#968978')
 for(let i=0;i<4;i++){
    box(C,.218-i*.16,P+.224+i*.315,2.82,.172,.36,'#8e6752')
    box(C,.304-i*.16,P+.231+i*.315,2.92,.04,.39,'#b38d6b')
 }
 // Sloping roof over the gallery, including the shallow side returns.
 const p0=F-.08,p1=P+.34
 const shed=v=>sill+(p1-v)*porch[7]
 const a0=edge-.28,a1=R+.28
 for(let j=0;j<18;j++){
    const f=p0+(p1-p0)*j/18,g=p0+(p1-p0)*(j+1)/18
    const t=(u,v,h=0)=>[u,shed(v)+h,v]
    m.quad(t(a0,f),t(a0,g,.012),t(a1,g,.012),t(a1,f),pick(['#483d37','#594d45','#51433f']))
    // Close the 12 mm vertical step between adjacent courses against sky.
    if(j<17)m.quad(t(a0,g),t(a1,g),t(a1,g,.012),t(a0,g,.012),'#403633')
 }
 for(const u of [a0,a1]){
   const q=[[u,sill-.13,p1],[u,sill-.13,p0],[u,shed(p0),p0],[u,sill,p1]]
   if(u===a1)q.reverse()
   m.quad(...q,shade)
   m.rod([u,shed(p0),p0],[u,sill,p1],.085,.085,white,5)
 }
 box(mid,sill-.127,P+.34,width+.666,.262,.165,white)
 box(mid,sill-.029,P+.458,width+.768,.087,.095,shade)
 box(mid,sill-.289,P-.06,width+.214,.168,.21,'#e2dacb')
 const posts=[edge+.089,L+.089,C-4.02,C-1.41,C+1.41,C+4.02,R-.089]
 for(let i=0;i<posts.length;i++){
    const u=posts[i]
    box(u,1.575,P-.063,.145,2.593,.145,white)
    for(let h of [.47,2.72])box(u,h,P-.063,.204,.195,.204,white)
    if(!i||i===4)continue
    const from=posts[i-1],d=u-from,n=Math.round(d/.144)
    for(let j=1;j<n;j++)box(from+j*d/n,.94,P-.061,.046,1.044,.046,white)
    for(let h of [.491,1.462])box(u-d/2,h,P-.062,d,.093,.133,white)
 }
 for(let u of [posts[0],posts.at(-1)]){
   for(let j=0;j<16;j++)box(u,.94,F+.147*j,.045,1.043,.046,white)
   for(let h of [.491,1.462])box(u,h,(F+P)/2,.135,.087,P-F,white)
 }
 box(C,1.635,F+.084,2.388,2.616,.227,white)
 box(C,1.527,F+.228,1.173,2.354,.132,wine)
 box(C,2.81,F+.211,2.168,.19,.078,glass)
 for(let j=-3;j<=3;j++)box(C+.27*j,2.809,F+.256,.021,.193,.034,shade)
 box(C,.478,F+.296,1.066,.159,.022,'#998268')
 box(C+.472,1.429,F+.365,.111,.24,.036,'#b39564')
 for(let s of [-1,1]){
   box(C+s*.871,1.647,F+.21,.32,2.03,.079,glass)
   pane(m,C+s*.871,1.647,F+.254,.32,2.03)
   for(let j=-2;j<=2;j++)box(C+s*.871,1.647+j*.34,F+.267,.33,.022,.033,white)
   box(C+s*.871,.505,F+.258,.31,.158,.051,shade)
   for(let h of [.832,1.565,2.296]){
     box(C+s*.267,h,F+.302,.448,.59,.042,panel)
     box(C+s*.267,h,F+.327,.389,.516,.023,wine)
   }
   const u=C+s*1.409
   box(u,2.267,F+.189,.181,.364,.232,lead)
   m.rod([u,2.096,F+.343],[u,2.422,F+.343],.107,.129,'#ffd187',8)
   m.rod([u,2.422,F+.343],[u,2.58,F+.343],.182,.031,lead,8)
 }
 m.ball(C+.472,1.419,F+.409,.066,.062,.07,'#d0a152',true)
 // Autumn on the porch. Keep the path between the two railings open.
 for(const s of [-1,1]){
   const chair=C+3.16*s,brown='#704636',cedar='#ae7957'
   m.frame(...m.point(chair,.34,F+1.14),a+s*.21)
   for(const side of [-1,1]){
     let k=side*.314
     for(let z of [-.232,.233])box(k,.293,z,.068,.586,.068,brown)
     box(k,.605,.013,.123,.066,.718,cedar)
     m.rod([k,.35,-.235],[k,1.122,-.418],.046,.042,brown,5)
     for(let z of [-.28,.24])box(k,.39,z,.082,.097,.076,cedar)
   }
   for(let j=-3;j<=3;j++){
     const u=j*.083
     box(u,.389,.028,.075,.047,.554,cedar)
     m.rod([u,.397,-.243],[u,1.186-j*j*.013,-.416],.052,.051,cedar,4)
   }
   box(0,.954,-.365,.72,.064,.049,brown)
   home()
   for(const j of [0,1,2]){
     const x=C+s*(1.015+.18*(j%2)),y=.316-.16*j,z=P+.25+j*.318
     const size=[.136,.104,.145][j]
     for(let n=0;n<9;n++){
       let t=n*Math.PI*2/9
       m.ball(x+Math.cos(t)*size*.51,y+size*.784,z+Math.sin(t)*size*.51,size*.53,size*.79,size*.53,
           ['#cc6728','#d59a49','#b3571c'][j],false,r)
     }
     m.rod([x,y+size*1.4,z],[x+s*.031,y+size*1.91,z],.024,.019,'#696239',5)
   }
   const k=C+s*4.94,v=P-.62
   for(let dx of [-.158,.158])m.rod([k,2.997,v],[k+dx,2.59,v],.008,.009,lead,4)
   m.rod([k,2.34,v],[k,2.56,v],.137,.227,'#805338',10)
   for(let j=0;j<51;j++){
     const t=j*2.39996,d=r()**.5*.38
     m.ball(k+d*Math.sin(t),2.71-d*.56+r()*.097,v+d*Math.cos(t),.081,.109,.083,
         pick(['#364831','#49592d','#8d3526','#bb5026','#cd772e']),false,r)
   }
 }
 box(C,.354,F+.598,1.53,.017,.699,'#544234')
 box(C,.367,F+.598,1.39,.015,.582,'#966842')
 frontGarden(m,h,{L,R,B,C,F,P,G,K,J,edge,x,y,z,a})
 driveBasket(m,h)
 postBox(m,670.9,-1035.4,Math.PI,'#283734','#674631')
 const [bx,bz]=h.world(-6.48,3.11)
 cycle(m,bx,bz,h.yaw+Math.PI*.5)
}
