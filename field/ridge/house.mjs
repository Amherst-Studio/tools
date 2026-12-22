// Custom 4623 shell. All local coordinates use the calibrated TOA09 frame
// of plan.json. Materials, trim, window selection and doors are original
// interpretations. Home address, parcel, volume and visitor route stay fixed.
import {gable} from './gable.mjs'
import {cornerBoards} from './corners.mjs'
import {rear,rearSolids} from './rear.mjs'
import plan from './plan.json' with {type:'json'}
import {pane} from '../../loop-detail.mjs'
import {height} from '../../graded-height.mjs'
export const {record,porch,roof,lot}=plan
const {x:X,z:Z,yaw,base:Y}=record, C=Math.cos(yaw),S=Math.sin(yaw)
export const world=(u,v)=>[X+C*u-S*v,Z+S*u+C*v]
export const ground=(u,v)=>height(...world(u,v))-Y
const yAt=(k,[u,v])=>{const [a,b,c]=roof.planes[k];return a*u+b*v+c}
export function solids4623(){
 const u=record.floor4623.map(p=>p[0]),v=record.floor4623.map(p=>p[1])
 const l=Math.min(...u),r=Math.max(...u),t=Math.min(...v),b=Math.max(...v)
 return [[...world((l+r)*.5,(t+b)*.5),r-l+.004,b-t+.004,yaw,record.floor4623.flatMap(p=>world(...p))],...rearSolids()]
}
export const entry4623={
 i:1,l:-.708,r:5.915,side:0,u:porch.axis,d:porch.back,
 base:world(porch.axis,porch.back),step:lot.walk.step,depth:porch.toe-porch.back
}
export const stairs4623=[
 [porch.l,porch.r,8.39,porch.toe,.55],
 [porch.l,porch.r,8.08,8.39,.683],
 [porch.l,porch.r,porch.back,8.08,porch.top]
]
const ivory='#e8e4d7',sill='#d1cabe',drip='#716e66',black='#363739',rust='#936559'
const lap=['#d2cfc2','#cfccbf','#d2cec3','#d4d1c5','#d1cfc3','#d1cdc2']
const reveal='#586057',slate='#575757',glass='#4a565e',plinth='#928c84'
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const lerp=(a,b,t)=>[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]
const pos=([u,v],y)=>[u,y,v]
function band(p,f){
 const out=[]
 for(let i=0;i<p.length;i++){
  const A=p[i],B=p[(i+1)%p.length],a=f(A),b=f(B)
  if(a>=0)out.push(A)
  if(a*b<0)out.push(lerp(A,B,a/(a-b)))
 }
 return out
}
export function home4623(m,detail=true){
 const frame=(u=0,v=0,a=0)=>{const [x,z]=world(u,v);m.frame(x,Y,z,yaw+a)}
 const box=(...a)=>m.box(...a)
 const textured=(pts,slot,uv)=>{
   for(let j=2;j<pts.length;j++)for(const i of [0,j-1,j]){
     m.pos.push(...m.point(...pts[i]));m.col.push(slot,...uv(pts[i]))
   }
 }
 const tri=(A,B,D,c)=>m.tri(A,B,D,c)
 const rod=(A,B,r,c,n=6)=>m.rod(A,B,r,r,c,n)
 frame()
 // Each projected point belongs to a single roof region. Valleys are
 // intersections, short vertical transitions use the actual second plane.
 for(const [key,uv] of roof.patches){
   const p=uv.map(q=>pos(q,yAt(key,q))),[a,b]=roof.planes[key],len=Math.hypot(a,b)
   if(detail)textured(p,-10,([u,,v])=>[(b*u-a*v)/(5.68*len),(a*u+b*v)*Math.hypot(1,len)/(6.42*len)])
   else tri(...p,slate)
 }
 // A clockwise roof boundary has the outside to the left in (u,v).
 // Draw foundation, raked clapboard courses and a sealed fascia all the
 // way to each change of pitch. The underside of a dormer stops on its host.
 function face(A,B,lowA,lowB,highA,highB,exposed=true){
   const L=dist(A,B)
   if(L<.00008)return
   const normal=[(A[1]-B[1])/L,(B[0]-A[0])/L]
   function at([d,y],t=0){
     const P=lerp(A,B,d/L)
     return [P[0]+normal[0]*t,y,P[1]+normal[1]*t]
   }
   const edge=exposed?.795:Math.min(lowA,lowB)
   const region=[[0,lowA],[L,lowB],[L,highB],[0,highA]]
   function paint(poly,col,depth=()=>0){
     for(let i=2;i<poly.length;i++){
       const [a,b,c]=[poly[0],poly[i-1],poly[i]]
       if((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])<=.000001)continue
       tri(...[a,b,c].map(q=>at(q,depth(q))),col)
     }
   }
   if(!detail){paint(region,lap[1]);return}
   if(exposed)paint(band(region,([,y])=>edge-y),plinth)
   const pitch=.143
   const y0=Math.max(edge,Math.min(lowA,lowB)),end=Math.max(highA,highB)
   for(let i=Math.floor((y0-.795)/pitch);.795+i*pitch<end;i++){
     const h=.795+i*pitch
     const board=band(band(region,([,y])=>y-Math.max(h,y0)),([,y])=>h+pitch-y)
     if(!board.length)continue
     paint(board,lap[(i+60)%6],([,y])=>.012*(1-(y-h)/pitch))
     // The lip has real depth, rather than dark stripes painted on siding.
     for(let j=0;j<board.length;j++){
       const p=board[j],q=board[(j+1)%board.length]
       if(Math.abs(p[1]-h)+Math.abs(q[1]-h)<.00001&&q[0]-p[0]>.0002)
         m.quad(at(p),at(q),at(q,.012),at(p,.012),drip)
     }
   }
 }
 function strip(A,B,lowA,lowB,hiA,hiB,k){
   if(dist(A,B)<.00008)return
   const a=Math.max(lowA,hiA-.134),b=Math.max(lowB,hiB-.134)
   face(A,B,lowA,lowB,a,b,!k)
   const D=pos(A,hiA),E=pos(B,hiB)
   if(hiA-a>.00001)tri(pos(A,a),pos(B,b),D,ivory)
   if(hiB-b>.00001)tri(pos(B,b),E,D,ivory)
   if(detail&&dist(A,B)>.07){
     rod(D,E,.021,black,5)
     if(!k&&Math.abs(hiA-hiB)<.005&&dist(A,B)>1.2)
       rod(pos(A,a+.029),pos(B,b+.029),.049,sill,7)
   }
 }
 const {l,r,back,front,head}=porch
 for(const [upper,lower,A,B] of roof.sides){
   const top=q=>yAt(upper,q)
   if(!lower&&Math.abs(A[1]-front)<.0001&&Math.abs(B[1]-front)<.0001&&A[0]<l&&B[0]>r){
     for(const [a,b,foot] of [[A[0],l,-2],[l,r,head],[r,B[0],-2]]){
       const P=[a,front],Q=[b,front]
       strip(P,Q,foot,foot,top(P),top(Q),null)
     }
   }else strip(A,B,lower?yAt(lower,A):-2,lower?yAt(lower,B):-2,top(A),top(B),lower)
 }
 const end=porch.landingEnd
 for(const [A,B] of [[[l,end],[l,back]],[[l,back],[r,back]],[[r,back],[r,end]]])
   face(A,B,.815,.815,head,head)
 for(const [A,B] of [[[l,front],[l,end]],[[r,end],[r,front]]])
   face(A,B,.683,.683,head,head)
 m.quad([l,head,back],[r,head,back],[r,head,front],[l,head,front],ivory)
 box((l+r)/2,head+.058,front+.025,r-l+.134,.192,.102,sill)
 // All three step tops enter the runtime WalkLift index through slot −30.
 // Side faces and trim are untagged so they cannot create a second floor.
 for(const [a,b,t,d,top] of stairs4623){
   const q=[[a,top,t],[a,top,d],[b,top,d],[b,top,t]]
   if(detail)textured(q,-30,([u,,v])=>[u/2.41,v/2.41])
   else m.quad(...q,sill)
   for(let j=0;j<3;j++){
     const P=q[j],Q=q[j+1],low=-.75
     m.quad([P[0],low,P[2]],[Q[0],low,Q[2]],Q,P,plinth)
   }
   box((a+b)/2,top-.029,d+.004,b-a,.055,.022,sill)
 }
 function sash(u,v,a,w,bottom,h,pair=false){
   frame(u,v,a)
   const y=bottom+.5*h
   box(0,y,.027,w+.124,h+.138,.041,ivory)
   if(!detail){box(0,y,.059,w,h,.026,glass);return}
   box(0,y,.054,w+.039,h+.045,.024,reveal)
   const n=pair?2:1,s=w/n
   for(let i=0;i<n;i++){
     const x=(i+.5)*s-w*.5
     pane(m,x,y,.071,s-.048,h-.045)
     box(x,y,.081,s-.033,.044,.035,sill)
     for(const d of [-1,1]){
       box(x+d*(s/2-.009),y,.078,.031,h,.028,ivory)
       if(h>1.02)box(x,y+d*.251*h,.081,s-.035,.019,.016,ivory)
     }
     if(h>1.02)box(x,y,.081,.019,h-.024,.016,ivory)
   }
   box(0,bottom-.055,.083,w+.195,.09,.143,sill)
   box(0,bottom+h+.061,.06,w+.177,.074,.122,ivory)
 }
 // The pair of garage shed dormers and three taller south-facing gables
 // are isolated roof returns. Openings and all finish choices are inferred.
 for(const u of [-7.455,-2.83]){
   sash(u,3.775,0,1.92,4.395,1.194,true)
   sash(u,4.8503,0,1.315,1.182,1.354,true)
 }
 for(const g of roof.dormers){
   const base=yAt('mainSouth',[g.outerU,0])
   sash(g.outerU,g.ridgeV,-Math.PI/2,.764,base+.177,.985)
 }
 for(const v of [-5.45,-2.88,.08,2.91,5.68]){
   sash(12.367,v,-Math.PI/2,.961,1.425,1.442)
 }
 for(const u of [.46,2.72,4.972]){
   sash(u,front,0,.874,4.093,1.372)
 }
 sash(5.16,front,0,.804,1.455,1.346)
 sash(.38,front,0,.805,1.455,1.346)
 for(const u of [7.04,9.345,11.19]){
   const z=8.3401207+(u-5.915418)*.1240575/6.1838867
   sash(u,z,.0200575,.905,4.624,u>11?.764:1.12)
 }
 const poly=record.outline
 for(const [a,b,n] of [[14,13,1],[13,12,2],[12,10,1],[5,4,1],[4,3,1],[3,2,1]]){
   const A=poly[a],B=poly[b],d=dist(A,B),omega=Math.atan2(B[1]-A[1],B[0]-A[0])
   for(let i=0;i<n;i++)sash(...lerp(A,B,(i+.5)/n),omega,Math.min(.988,d/n-.33),1.255,1.792)
 }
 for(const u of [-8.11,-5.72,-3.44])sash(u,-7.661,Math.PI,.993,1.292,1.329)
 for(const u of [5.68,8.69,10.88]){
   if(u!==5.68)sash(u,-7.83343,Math.PI,.908,1.451,1.321)
   if(u<10)sash(u,-7.83343,Math.PI,.86,4.061,1.287)
 }
 // Measured rear wall 4623 and deck 6032. The door replaces our
 // inferred first sash over the deck. Neither survey locates a door.
 frame(5.68,-7.83343,Math.PI)
 const deckTop=.830
 box(0,deckTop+1.071,.047,1.143,2.142,.095,ivory)
 box(0,deckTop+1.047,.104,.948,2.052,.044,'#4b5b55')
 box(0,deckTop+.007,.087,1.122,.038,.191,sill)
 box(0,deckTop+2.144,.073,1.256,.073,.161,ivory)
 if(detail){
   pane(m,0,deckTop+1.323,.132,.743,1.194)
   for(const x of [-.388,.388])box(x,deckTop+1.323,.143,.037,1.253,.029,ivory)
   for(const y of [.711,1.935])box(0,deckTop+y,.143,.814,.034,.029,ivory)
   for(const y of [1.117,1.526])box(0,deckTop+y,.144,.754,.021,.014,sill)
   box(0,deckTop+1.323,.145,.025,1.186,.019,sill)
   box(-.415,deckTop+.993,.143,.067,.193,.034,black)
   box(-.344,deckTop+1.008,.172,.178,.027,.052,black)
   for(const x of [-.197,.197])box(x,deckTop+.353,.136,.338,.456,.02,'#586d65')
 }else box(0,deckTop+1.323,.138,.743,1.194,.019,glass)
 frame(porch.axis,back)
 box(0,1.85,.052,1.15,2.135,.109,ivory)
 box(0,1.866,.115,.945,2.057,.037,'#563b32')
 if(detail){
   pane(m,0,2.228,.14,.692,.81)
   box(0,2.228,.149,.034,.8,.017,sill)
   box(0,2.228,.149,.695,.031,.016,sill)
   for(const x of [-.192,.192])box(x,1.327,.142,.32,.693,.021,'#725043')
   box(.369,1.811,.162,.062,.254,.041,'#a38c58')
   for(const x of [-1.121,1.121]){
     box(x,2.42,.063,.096,.315,.071,black)
     box(x,2.42,.143,.147,.24,.12,'#e8cd9a')
     box(x,2.552,.136,.187,.042,.192,black)
   }
 }
 // The projected historical door center stays on the restored north wall.
 const {u:gv,v:gu,width:w}=lot.bay
 frame(-gu,gv,Math.PI/2)
 const apronY=ground(-gu,gv)+.026
 box(0,apronY+1.181,.043,w+.238,2.424,.076,ivory)
 box(0,apronY+1.141,.087,w,2.284,.028,'#d4d1c6')
 if(detail){
   for(let i=0;i<5;i++){
     const y=apronY+.23+.452*i
     box(0,y-.217,.112,w,.023,.019,drip)
     for(let j=0;j<8;j++){
       const x=(j-3.5)*.602
       if(i===4)pane(m,x,y,.12,.479,.251)
       else box(x,y,.116,.48,.289,.025,ivory)
     }
   }
 }
 // The compressible strip conforms to every point of the actual slope.
 for(let i=0;i<20;i++){
   const p=j=>{const x=w*(j/20-.5);return [x,ground(-gu-.13,gv+x)+.020,.13]}
   const P=p(i),Q=p(i+1)
   m.quad(P,Q,[Q[0],apronY+.137,.13],[P[0],apronY+.137,.13],black)
 }
 frame()
 // Two elevated clusters around the primary ridge. Individual flue
 // count and details cannot be resolved from the airborne survey.
 for(const [u,v,peak] of [[7.282,-6.907,11.41],[6.895,5.993,11.43]]){
   box(u,9.29,v,1.003,(peak-9.29)*2,1.007,rust)
   box(u,peak-.085,v,1.126,.165,1.139,plinth)
   if(detail)for(let j=0;j<2;j++)box(u,peak+.079,v+.26*(j?1:-1),.384,.176,.334,black)
 }
 if(detail)cornerBoards(m,record,roof)
 rear(m,detail)
 if(detail)gable(m,record,roof)
 m.frame()
 return {entry:entry4623,solid:record.parts,opening:{...lot.bay,wing:record.parts[0]}}
}
