import {height} from './graded-height.mjs'
// Neighborhood street furniture. Curved metal box, closed ends, bent lip,
// handle, flag and the timber connection below. The post follows the slope.
export function ruralBox(m,x,z,a,shade,wood){
 const y=height(x,z)
 m.frame(x,y,z,a)
 const box=(...v)=>m.box(...v),steel='#746b5a',latch='#a09d92'
 box(0,.51,0,.146,1.37,.149,wood)
 for(let i of [-1,1]){
   box(i*.067,.55,.079,.011,1.195,.012,'#a78a67')
   box(0,.979+i*.046,.116,.151,.022,.69,'#8e6a48')
 }
 box(0,.983,.125,.161,.122,.701,wood)
 m.rod([0,.517,0],[0,.966,.389],.065,.065,wood,4)
 for(let h of [.628,.98])m.rod([-.082,h,.037],[.082,h,.037],.027,.027,steel,8)
 box(0,1.06,.165,.363,.061,.679,'#232a2e')
 box(0,1.174,.167,.366,.219,.676,shade)
 const arc=(t,f,r)=>[Math.cos(t)*r,1.284+Math.sin(t)*r,f]
 for(let j=0;j<16;j++){
   const t=j*Math.PI/16,b=(j+1)*Math.PI/16
   m.quad(arc(t,-.17,.183),arc(b,-.17,.183),arc(b,.505,.183),arc(t,.505,.183),shade)
   for(let v of [-.17,.505]){
     const l=arc(t,v,.183),r=arc(b,v,.183)
     if(v>0)m.tri([0,1.284,v],l,r,shade)
     else m.tri([0,1.284,v],r,l,shade)
     m.rod(l,r,.009,.009,steel,5)
   }
 }
 for(let s of [-1,1])box(.181*s,1.187,.507,.021,.216,.015,steel)
 box(0,1.096,.52,.368,.017,.026,steel)
 box(0,1.465,.455,.079,.026,.224,steel)
 box(0,1.487,.559,.087,.043,.026,latch)
 box(.207,1.34,.227,.025,.324,.043,'#922f26')
 box(.207,1.465,.29,.035,.091,.142,'#ba3925')
 m.rod([.18,1.192,.231],[.234,1.192,.231],.037,.037,latch,9)
}
