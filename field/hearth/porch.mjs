// 117100_905895 • original autumn decoration and joinery. These details
// fit the existing measured shell. They are not observations of a resident.
import {planFor} from '../../home-plan.mjs'
import {random} from '../../../src/geo.js'
export function porch(m){
 const x=662,y=-12.367,z=-1016,a=-2.851
 const {left:L,right:R,porch:P,front:F,door:C,edge}=planFor(x,z,a)
 const home=()=>m.frame(x,y,z,a)
 const r=random(175031),tau=Math.PI*2
 const pick=A=>A[Math.floor(r()*A.length)]
 const box=(...xyz)=>m.box(...xyz)
 const ink='#352d2a',gold='#c59557',old='#906637',ivory='#f5eddd',cream='#c8bfb0'
 // A mitred moulding measures its own reveal from one chamfer to the next.
 function rim(u,h,v,w,d,profile){
   let last
   for(const [inset,depth,color] of profile){
     const X=w*.5-inset,Y=d*.5-inset
     const row=[[-X,-Y],[X,-Y],[X,Y],[-X,Y]].map(([i,j])=>[u+i,h+j,v+depth])
     if(last)for(let i=0;i<4;i++)m.quad(last[i],last[(i+1)%4],row[(i+1)%4],row[i],color)
     last=row
   }
 }
 function ring(u,h,v,rx,ry,tint,size,n=24){
   let last
   for(let j=0;j<=n;j++){
     const q=j*tau/n,p=[u+rx*Math.cos(q),h+ry*Math.sin(q),v]
     if(last)m.rod(last,p,size,size,tint,6)
     last=p
   }
 }
 home()
 // Shadow box below the gutter. The numbers themselves are enamel from
 // the existing town type atlas, attached at v=7.481 by Neighborhood.
 box(C,2.976,7.458,.893,.237,.038,'#29302c')
 rim(C,2.976,7.477,.892,.236,[[0,-.016],[.007,.002,old],[.014,.003,gold],[.019,0,ink]])
 for(const k of [-1,1]){
   box(C+.23*k,3.035,7.433,.082,.1,.038,ink)
   m.ball(C+k*.417,2.976,7.48,.009,.009,.008,gold)
 }
 // The porch screen door rail is set back from the glass on either side.
 const panel=[[0,0],[.006,.016,'#572532'],[.016,.024,'#9e5154'],[.024,.019,'#823840'],
    [.03,.007,'#511d29'],[.034,.007,'#421923'],[.052,.025,'#92424b'],[.06,.024,'#793442']]
 for(const k of [-1,1]){
   for(const h of [.832,1.565,2.296]){
     const u=C+k*.267
     rim(u,h,F+.32,.46,.61,panel)
     box(u,h,F+.342,.344,.494,.008,'#793442')
   }
   const u=C+k*.871
   rim(u,1.647,F+.245,.396,2.113,[[0,-.04],[.012,.02,cream],[.025,.026,ivory],[.044,.009,'#9c9589']])
   rim(u,.505,F+.276,.342,.191,[[0,-.013],[.013,.018,ivory],[.03,.007,cream]])
   for(let j=-2;j<=2;j++)box(u,1.647+j*.34,F+.285,.32,.008,.009,'#fffbee')
   box(C+k*.612,1.539,F+.239,.037,2.393,.112,'#eee7da')
   box(C+k*.593,1.539,F+.278,.009,2.38,.027,'#462e2a')
   for(const [u,h,b] of [[1.12,1.601,2.492],[1.074,1.633,2.477]]){
     box(C+k*u,h,F+.227,.029,b,.084,cream)
   }
   box(C+k*1.115,.464,F+.235,.16,.239,.098,ivory)
   box(C+k*1.115,.589,F+.235,.18,.035,.107,cream)
   // Slender bronze lantern glazing bars, rolled rim and finials.
   const U=C+k*1.409,V=F+.343
   for(let i=0;i<8;i++){
     const t=i*tau/8
     m.rod([U+.109*Math.cos(t),2.096,V+.109*Math.sin(t)],
           [U+.131*Math.cos(t),2.422,V+.131*Math.sin(t)],.008,.008,ink,6)
   }
   for(const [h,rad] of [[2.095,.126],[2.411,.147],[2.425,.182]]){
     m.rod([U,h-.013,V],[U,h+.011,V],rad,rad-.004,ink,8)
   }
   m.rod([U,2.031,V],[U,2.086,V],.027,.118,ink,8)
   m.ball(U,2.591,V,.036,.039,.036,old,true)
   m.ball(U,2.022,V,.027,.026,.027,old,true)
 }
 for(const [h,w,d,col] of [[2.704,2.207,.038,ivory],[2.933,2.432,.052,cream],[2.967,2.477,.029,ivory]])
    box(C,h,F+.207,w,d,.201,col)
 // Kick plate, threshold, escutcheon and lock seat.
 for(let j=-2;j<=2;j++)for(const i of [-1,1])m.ball(C+.244*j,.478+.059*i,F+.311,.005,.005,.004,old)
 box(C,.392,F+.313,1.12,.015,.035,'#ab8759')
 box(C,.366,F+.294,1.269,.048,.113,'#b9a28b')
 box(C,.349,F+.338,1.248,.016,.043,old)
 box(C+.472,1.429,F+.32,.091,.221,.06,old)
 for(const h of [1.419,1.665]){
   m.rod([C+.472,h,F+.294],[C+.472,h,F+.374],.054,.048,old,12)
   m.rod([C+.472,h,F+.374],[C+.472,h,F+.387],.048,.043,gold,12)
 }
 m.rod([C+.472,1.665,F+.387],[C+.472,1.665,F+.388],.043,0,gold,12)
 box(C+.472,1.665,F+.388,.017,.006,.004,ink)
 ring(C,1.593,F+.406,.066,.079,gold,.008,18)
 m.ball(C,1.665,F+.364,.058,.047,.045,old,true)
 m.ball(C,1.527,F+.348,.031,.032,.04,old,true)
 // Dried grapevine wreath. Each leaf curls about its own vein.
 m.rod([C,2.399,F+.338],[C,2.399,F+.428],.016,.018,old,8)
 for(let j=0;j<3;j++)ring(C,2.117,F+.414+j*.011,.264+j*.016,.26+j*.014,'#603721',.021,28)
 for(let i=0;i<127;i++){
    const t=tau*i/127,rad=.228+r()*.109
    const u=C+rad*Math.cos(t),h=2.117+rad*Math.sin(t)
    const v=F+.454+r()*.019,angle=t+1.41+(r()-.5)*1.73
    const len=.032+r()*.047,w=len*(.32+r()*.26)
    const pt=(s,b,d)=>[u+len*s*Math.cos(angle)-w*b*Math.sin(angle),h+len*s*Math.sin(angle)+w*b*Math.cos(angle),v+d]
    const leaf=pick(['#966033','#8b4626','#9d652c','#a94822','#e7983c','#b47c33','#e6b65d','#7c2820','#b85422','#815331','#625a2d'])
    const tip=pt(1,0,.013),base=pt(-1,0,-.021),fold=pt(.02,0,.023)
    for(let k of [1,-1]){
       const p=pt(.06,k,.003)
       const verts=k===1?[tip,p,base,fold]:[base,p,tip,fold]
       m.quad(...verts,k===1?leaf:pick([leaf,'#934529','#a46b32']))
    }
    if(i%8===0)m.ball(u,h,v+.019,.018,.017,.016,'#b9331d')
 }
 // Post plinths with a drip edge, fine beading below the header.
 for(const u of [edge+.089,L+.089,C-4.02,C-1.41,C+1.41,C+4.02,R-.089]){
   for(const [h,w,b,color] of [[.37,.242,.061,cream],[.411,.222,.032,ivory],[.57,.217,.028,cream],
     [.59,.228,.023,ivory],[.61,.172,.017,cream],[2.595,.179,.026,ivory],[2.627,.229,.032,cream],
     [2.651,.242,.023,ivory],[2.795,.266,.06,ivory]])
       box(u,h,P-.063,w,b,w,color)
 }
 box((edge+R)/2,2.778,P-.077,R-edge+.226,.047,.27,cream)
 // Deck seams are recessed. Sparse end joints and sun-bleached streaks
 // share the same 148 mm course rhythm as the boards behind the treads.
 for(let i=0;i<16;i++){
    const z=F+.074+i*.148
    box((edge+R)/2,.335,z-.074,R-edge,.006,.006,'#554437')
    for(let x=edge+.26+r()*2;x<R-.05;x+=3.1+r()*.6)box(x,.34,z,.006,.004,.144,'#675548')
    for(let j=0;j<10;j++){
       const u=C-3+r()*6
       const v=z-.052+j*.0115+(r()-.5)*.001,w=.038+r()*.26,h=.002+r()*.003
       m.quad([u-w,.341,v],[u-.024,.341,v+h],[u+w,.341,v],[u+.06,.341,v-h],
         pick(['#9b8672','#b69e88','#aa927b']))
    }
 }
 for(let i=0;i<4;i++){
    const h=.324-i*.16,z=P+.426+i*.315
    box(C,h-.051,z-.018,2.82,.023,.012,'#604434')
    box(C,h-.01,z+.004,2.912,.018,.008,'#c19d76')
    for(let q of [.133,.262])box(C,h-.001,z-q,2.91,.005,.006,'#79573f')
    for(let j=0;j<4;j++)box(C+(j-1.5)*.71,h-.111,z-.031,.008,.098,.015,'#674736')
 }
 // Bound coir mat and woven inset bands, resting on the original backing.
 const thread=(u,v,w,d,col)=>box(C+u,.375,F+.598+v,w,.0025,d,col)
 for(let k of [-1,1]){
   thread(k*.642,0,.032,.503,'#593f2c');thread(0,k*.241,1.28,.022,'#593f2c')
   thread(k*.61,0,.009,.466,'#cf9e64');thread(0,k*.218,1.23,.009,'#cf9e64')
 }
 for(let j=-6;j<=6;j++)for(let k of [-1,1])for(const q of [-1,1]){
   const u=C+j*.088,v=F+.598
   const row=[[u,.377,v],[u+.037*k,.377,v+.052*q],[u+.043*k,.377,v+.052*q],[u+.006*k,.377,v]]
   if(k*q<0)row.reverse()
   m.quad(...row,k*q===1?'#714a2e':'#be8b56')
 }
 m.frame()
}
