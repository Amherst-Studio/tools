// Southeast corner of Main and South Whitney. Town structure 9460.
// East is +u, south is +v. Fitted roof elevations are in the lidar datum.
// Openings and finishes are interpretive. See EAST.md for evidence limits.
import rec from './east9460.json' with {type:'json'}
import planes from './planes9460.json' with {type:'json'}
import {height} from '../../../graded-height.mjs'
import {pane} from '../../../loop-detail.mjs'
const {origin:[X,Z],yaw}=rec,C=Math.cos(yaw),S=Math.sin(yaw)
const world=(u,v)=>[X+C*u-S*v,Z+C*v+S*u]
const Y=height(...world(1.42,-1))
const ground=(u,v)=>height(...world(u,v))-Y
const profile=key=>([u,v])=>{
 const {abc:[a,b,c]}=planes[key]
 return a*u+b*v+c-66.87
}
const high=['highW','highE'],low=['lowW','lowE'],entry=['porch'],link=['link'],bay=['rear']
const top=(keys,p)=>Math.min(...keys.map(k=>profile(k)(p)))
export const solids9460=()=>[[549.89,1612.64,10.5,26.8,yaw,rec.features[9460].xz.slice(0,-1).flat()]]
function clip(ring,f){
 const out=[]
 for(let i=0;i<ring.length;i++){
  const A=ring[i],B=ring[(i+1)%ring.length],a=f(A),b=f(B)
  if(a<=0)out.push(A)
  if(a*b<0)out.push(A.map((x,j)=>x+(B[j]-x)*a/(a-b)))
 }
 return out
}

export function home9460(m){
 const bone='#f6f1e0',chalk='#dedcce',sand='#697a79',tin='#81898c',char='#393c40'
 const ivy='#2a4743',ash='#686d6d',oak='#793e32',cream=['#93a9ad','#9aaeb0','#93a6a9','#97a9ac','#95a8aa']
 const frame=(x=0,z=0,q=0)=>{
  const [a,b]=world(x,z)
  m.frame(a,Y,b,yaw+q*Math.PI/2)
 }
 const box=(...args)=>m.box(...args)
 const rod=(a,b,r,col=chalk,n=6)=>m.rod(a,b,r,r,col,n)
 // Clip every roof patch to the lower envelope of the fitted planes.
 // Keep material coordinates parallel to the eave and the true pitch.
 function roof(l,n,r,s,keys,hide=[]){
  for(const key of keys){
   const h=profile(key),{abc:[a,b]}=planes[key]
   const w=Math.hypot(a,b)
   let ring=[[l,n],[l,s],[r,s],[r,n]]
   for(const k of keys)if(k!==key)ring=clip(ring,p=>h(p)-profile(k)(p))
   const at=(p,d=0)=>[p[0],h(p)+d,p[1]]
   for(let j=2;j<ring.length;j++){
    const pts=[ring[0],ring[j-1],ring[j]]
    for(const p of pts){
     m.pos.push(...m.point(...at(p)))
     m.col.push(-10,(b*p[0]-a*p[1])/w/5.68,(a*p[0]+b*p[1])/w*Math.hypot(1,w)/6.42)
    }
    m.tri(...pts.reverse().map(p=>at(p,-.155)),chalk)
   }
   for(let j=0;j<ring.length;j++){
    const A=ring[j],B=ring[(j+1)%ring.length]
    const side=[l,s,r,n].findIndex((t,k)=>Math.abs(A[k%2]-t)+Math.abs(B[k%2]-t)<.0001)
    if(side<0){
     if(B[0]>A[0]||A[0]===B[0]&&B[1]>A[1])rod(at(A),at(B),.054,char)
     continue
    }
    if(hide.includes(side))continue
    m.quad(at(A),at(A,-.155),at(B,-.155),at(B),bone)
    rod(at(A),at(B),.029,char)
    if(Math.abs(h(A)-h(B))<.145)rod(at(A,-.081),at(B,-.081),.069,chalk,8)
   }
  }
 }

 frame()
 roof(-.251,-.297,7.552,10.058,high)
 roof(1.592,9.84,7.533,16.594,low,[3])
 roof(-.248,9.851,1.781,16.356,entry,[2,3])
 roof(1.641,16.143,6.893,18.935,link,[3,1])
 roof(1.571,18.802,9.795,26.31,bay)
 // Straight runs in local face coordinates, lap boards raked to fit.
 function wall(u,v,q,L,keys,plinth=.512,base=-2.88){
  frame(u,v,q)
  const uv=t=>[u+[1,0,-1,0][q]*t,v+[0,1,0,-1][q]*t]
  const ceiling=t=>top(keys,uv(t))-.079
  box(L/2,(plinth+base)/2,-.078,L,plinth-base,.174,'#938e80')
  box(L/2,plinth-.052,.018,L,.105,.046,sand)
  const max=Math.max(ceiling(0),ceiling(L),ceiling(L/2))+.31
  const pt=([t,y],d)=>[t,y,d]
  for(let i=0,y=plinth;y<max;i++,y+=.127){
   let r=[[0,y],[L,y],[L,y+.127],[0,y+.127]]
   for(const k of keys)r=clip(r,([t,h])=>h+.079-profile(k)(uv(t)))
   if(!r.length)break
   const p=a=>pt(a,.027-(a[1]-y)*.154)
   for(let j=2;j<r.length;j++)m.tri(p(r[0]),p(r[j-1]),p(r[j]),cream[(i*3+q)%5])
   if(r[1][0]>r[0][0]&&r[1][1]===y&&r[0][1]===y)
     m.quad(pt(r[0],.005),pt(r[1],.005),p(r[1]),p(r[0]),sand)
  }
  // The rear corner is inside the low link. Inset only this casing
  // or its edge shows through each of the sloping clapboards.
  const inner=u===1.754&&v===16.399&&q===0
  for(const t of [inner?.071:.044,L-.044]){
   const h=ceiling(t)
   box(t,(h+plinth)/2,.017,.118,h-plinth,.078,bone)
  }
 }

 // The long east elevation runs 231 mm past the western entry wing.
 wall(7.288,0,2,7.288,high)
 wall(0,0,1,9.86,high)
 wall(7.288,9.86,3,9.86,high)
 wall(0,9.86,0,7.288,high)
 wall(1.754,9.86,1,6.539,low,.335)
 wall(7.288,16.399,3,6.539,low,.183)
 wall(1.754,16.399,0,5.534,low,.183)
 wall(0,9.86,1,6.308,entry,.36)
 wall(0,16.168,0,1.754,entry,.36)
 wall(1.754,16.399,1,2.513,link,-1.024)
 wall(6.772,18.912,3,2.513,link,-1.513)
 wall(1.754,18.912,1,7.205,bay,-1.979)
 wall(1.754,26.117,0,7.851,bay,-1.979)
 wall(9.605,26.117,3,7.205,bay,-1.979)
 wall(9.605,18.912,2,2.833,bay,-1.846)
 // Traditional meeting rails, putty, projecting drip cap and sill.
 function casing(x,y,w,h){
  box(x,y,.048,w+.17,h+.17,.041,'#706a5f')
  for(const s of [-1,1]){
   box(x+s*(w+.099)/2,y,.077,.103,h+.17,.093,bone)
   box(x,y+s*(h+.055)/2,.082,w,.06,.091,chalk)
  }
  box(x,y+h/2+.081,.106,w+.253,.061,.114,bone)
  box(x,y-h/2-.084,.093,w+.292,.068,.189,chalk)
 }
 function sash(u,v,q,y,w=.89,h=1.231,pair=false){
  frame(u,v,q)
  casing(0,y,w,h)
  for(const i of pair?[-1,1]:[0]){
   const x=i*w*.25,L=pair?w*.5:w
   pane(m,x,y,.086,L,h)
   box(x,y,.111,L,.049,.046,bone)
   for(let j=1;j<=2;j++)box(x+L*(j/3-.5),y+h/4,.112,.017,h/2,.021,chalk)
   box(x,y+h/4,.11,L,.022,.021,chalk)
  }
  if(pair)box(0,y,.111,.081,h,.059,bone)
 }

 function shutter(u,v,q,h){
  frame(u,v,q)
  for(const sign of [-1,1]){
    const t=sign*.765
    box(t,h,.07,.341,1.454,.067,ivy)
    for(const offset of [-.344,.344]){
      box(t,h+offset,.109,.268,.584,.024,'#203733')
      for(let i=-4;i<=4;i++)box(t,h+offset+i*.059,.126,.263,.03,.023,'#34544f')
    }
  }
 }
 for(const u of [1.418,3.657,5.908]){
   for(const h of [1.946,4.976]){
    if(u===1.418&&h<3)continue
    sash(u,0,2,h,.896,1.397);shutter(u,0,2,h)
   }
 }
 sash(3.464,0,2,7.452,.673,.927)
 for(const v of [1.342,3.684,6.321,8.547]){
   for(const [u,q]of [[0,1],[7.288,3]]){
    sash(u,v,q,4.976,.925,1.384)
    if(q===1||v!==3.684)sash(u,v,q,1.946,.922,1.399)
   }
   if(v<4)shutter(0,v,1,1.946)
 }
 for(const v of [11.32,14.76]){
  sash(7.288,v,3,1.595,1.492,1.183,true)
  sash(7.288,v,3,4.162,.921,1.069)
  sash(1.754,v,1,4.656,.792,.814)
 }
 sash(0,13.825,1,1.79,2.19,1.47,true)
 sash(.841,16.168,0,1.804,.898,1.23)
 sash(4.33,16.399,0,4.273,.961,1.075)
 sash(4.33,16.399,0,1.974,1.158,1.067)
 for(const t of [3.689,7.665])sash(t,26.117,0,-.394,1.34,.614,true)
 for(const v of [20.418,24.286])sash(9.605,v,3,-.473,1.358,.616,true)
 function lantern(x,y){
  box(x,y,.071,.129,.224,.085,ivy)
  box(x,y,.176,.124,.184,.123,'#eacfa0')
  box(x,y-.114,.176,.15,.048,.15,char)
  m.rod([x,y+.091,.176],[x,y+.208,.176],.133,.028,char,8)
  for(const s of [-1,1])box(x+s*.06,y,.239,.013,.186,.013,char)
 }
 function door(u,v,q,h,w,d){
  frame(u,v,q)
  casing(0,h+d/2,w,d)
  box(0,h+d/2,.089,w,d,.064,oak)
  pane(m,0,h+d*.73,.127,w*.76,d*.397)
  for(const s of [-1,1]){
   box(s*w*.383,h+d*.73,.131,.042,d*.418,.024,bone)
   box(0,h+d*(.73+s*.204),.132,w*.78,.041,.022,bone)
   box(s*w*.122,h+d*.73,.131,.023,d*.39,.021,chalk)
   box(0,h+d*(.73+s*.061),.133,w*.761,.024,.024,chalk)
   box(s*w*.2,h+d*.277,.132,w*.321,.777,.027,'#5a2b25')
   box(s*w*.2,h+d*.277,.145,w*.261,.71,.023,'#8e4938')
  }
  box(0,h+.018,.141,w+.204,.056,.194,tin)
  box(.36,h+.99,.137,.067,.186,.05,'#ab8753')
  m.ball(.36,h+.99,.184,.041,.041,.041,'#ac8154')
  lantern(.768,h+1.739)
 }

 // Six-panel front entrance with a narrow brass mail slot. Keep
 // the yard door glazed for daylight under the side roof.
 frame(1.418,0,2)
 casing(0,1.5885,.996,2.107)
 box(0,1.5885,.089,.996,2.107,.064,'#213d40')
 for(const x of [-.222,.222])for(const [y,panel] of [[.958,.529],[1.819,.829],[2.455,.201]]){
  box(x,y,.123,.363,panel,.033,'#10292c')
  box(x,y,.148,.326,panel-.033,.029,'#395b59')
  box(x,y,.169,.284,panel-.079,.018,'#2c4d4e')
 }
 const brass='#b29861'
 box(0,.551,.131,1.179,.052,.203,tin)
 box(0,1.312,.151,.293,.078,.055,brass)
 box(0,1.315,.184,.242,.026,.018,'#3d392d')
 box(-.442,1.536,.141,.064,.229,.052,brass)
 m.ball(-.442,1.556,.205,.042,.041,.045,brass)
 lantern(.784,2.19)
 for(const x of [-.602,.602]){
  box(x,1.819,.116,.124,2.658,.147,bone)
  box(x,.723,.137,.182,.32,.188,chalk)
  for(const y of [.90,3.119])box(x,y,.139,.198,.071,.2,bone)
 }
 casing(0,2.923,1.009,.348)
 pane(m,0,2.923,.117,1.009,.348)
 for(const x of [-.175,.175])box(x,2.923,.142,.038,.363,.043,bone)
 box(0,3.229,.121,1.532,.108,.336,bone)
 box(0,3.312,.128,1.636,.063,.387,tin)
 door(0,10.711,1,.395,.93,2.058)
 // Two west-facing carriage doors along paved drive 2471, staggered with the grade.
 for(const v of [20.297,23.227]){
   const h=ground(1.754,v)+.074
   frame(1.754,v,1)
   casing(0,h+.989,2.486,1.978)
   box(0,h+.985,.081,2.49,1.98,.038,'#655f55')
   for(let i=0;i<4;i++){
     const y=h+.249+.492*i
     box(0,y,.113,2.474,.479,.041,chalk)
     for(let j=0;j<4;j++){
       const a=(j-1.5)*.609
       box(a,y,.142,.546,.363,.032,'#a9a99d')
       if(i===3){
         pane(m,a,y,.163,.487,.299)
         box(a,y,.172,.031,.305,.021,bone)
       }else box(a,y,.16,.478,.29,.027,bone)
     }
   }
   box(0,h+.77,.191,.162,.047,.046,char)
   // Taper the concrete threshold into both ends of the sloping drive.
   function rim(p,r){
    m.quad(p,[p[0],h-.428,p[2]],[r[0],h-.428,r[2]],r,ash)
   }
   // Both long edges follow the actual camber. A single quad cut
   // through the high corner of the first bay by almost a decimeter.
   let a,b
   for(let i=0;i<=12;i++){
     const t=(i-6)*.2165
     const c=[t,Math.max(h+.028,ground(1.584,v+t)+.030),.17]
     const d=[t,ground(1.168,v+t)+.025,.586]
     if(!i)rim(c,d)
     else{m.quad(a,b,d,c,tin);rim(b,d)}
     if(i===12)rim(d,c)
     a=c;b=d
   }
 }
 frame(1.754,21.76,1)
 lantern(0,.145)
 const step=(x,z,w,d,h,col)=>{
   box(x,(h-.62)/2,z,w-.003,h+.619,d-.003,col)
   const A=[[x-w/2,z-d/2],[x-w/2,z+d/2],[x+w/2,z+d/2],[x+w/2,z-d/2]]
   for(let j=0;j<4;j++){
    const [u,v]=A[j],[b,c]=A[(j+1)%4]
    m.quad([u,h+.012,v],[u,h-.021,v],[b,h-.021,c],[b,h+.012,c],chalk)
   }
   for(const k of [0,1,2,2,3,0]){
    const [u,v]=A[k]
    m.pos.push(...m.point(u,h+.012,v))
    m.col.push(-6,u/2.68,v/2.68)
   }
 }

 // Both walk centerlines meet the recorded jambs. Step cap heights are
 // explicit walk surfaces. Rails are kept outside the path down the center.
 function stair(u,v,q,h,count,w,d){
   frame(u,v,q)
   const run=d+(count-1)*.292,lo=ground(u-(q===1?run:0),v-(q===2?run:0))+.03
   const dy=(h-lo)/count
   step(0,d*.5,w,d,h-.012,tin)
   for(let j=1;j<count;j++)step(0,d+(j-.5)*.292,w,.292,h-j*dy-.012,ash)
   for(const sign of [-1,1]){
    const x=sign*(w*.5-.056)
    const a=[x,h+.853,.187],b=[x,h+.853,d-.043],c=[x,h+.853-(count-1)*dy,run-.043]
    for(const p of [a,b,c])rod([x,p[1]-.898,p[2]],p,.026,ivy)
    rod(a,b,.037,ivy);rod(b,c,.037,ivy)
    rod([x,b[1]-.48,b[2]],[x,c[1]-.48,c[2]],.018,ivy)
   }
 }
 stair(1.418,0,2,.524,3,1.478,.887)
 stair(0,10.711,1,.384,4,1.308,.476)
 frame()
 // Two recorded retaining walls step with the driveway. Exposed height
 // and stone courses inferred. Keep the PWALK connector open in between.
 for(const id of [2555,3997]){
  const pts=rec.features[id].uv
  for(let i=1;i<pts.length;i++){
    const [x,z]=pts[i-1],[a,b]=pts[i],angle=Math.atan2(b-z,a-x)
    const L=Math.hypot(b-z,a-x),n=Math.ceil(L/.54)
    frame(x,z,angle*2/Math.PI)
    for(let j=0;j<n;j++){
      const t=(j+.5)/n,base=ground(x+(a-x)*t,z+(b-z)*t)
      box(t*L,base-.068,0,L/n,.504,.179,j%3?'#807b71':'#91897c')
      box(t*L,base+.22,0,L/n-.004,.072,.234,'#aca596')
    }
  }
 }
 frame()
 for(const [u,v,r,key] of [[-.059,.233,-.251,high],[7.347,.21,7.552,high],
    [7.347,16.12,7.533,low],[-.059,15.949,-.248,entry]]){
    const base=ground(u,v)+.176,h=top(key,[r,v])
    const a=[u,base,v],b=[u,h-.338,v],c=[r,h-.076,v]
    rod(a,b,.042,chalk,8);rod(b,c,.042,chalk,8)
    rod(a,[r,base-.078,v],.046,tin,8)
    for(const y of [base+.461,h-1.41])rod([u,y,v],[u,y+.047,v],.05,tin)
 }
 m.frame()
 return m
}
