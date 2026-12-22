// Original reconstruction of a Pioneer Valley step-through e-bike and
// docking post. Bike availability is staged, independent of real rentals.
import {height} from './graded-height.mjs'
export function bikeShare(m){
 const steel='#545e62',rim='#adb4b1',paint='#157c95',black='#24282b',trim='#60b4bf'
 const line=(p,q,r,c,n=6)=>m.rod(p,q,r,r,c,n)
 for(let k=0;k<7;k++){
   const x=-368.29+k*.987,z=1604.59-.032*k*.987
   m.frame(x,height(x,z)+.121,z,-.032)
   m.box(0,.041,0,.286,.134,.439,steel)
   m.box(0,.303,.061,.155,.581,.234,steel)
   for(const j of [-1,1]){
      m.box(.068*j,.413,-.093,.046,.664,.184,black)
      m.box(.081*j,.755,-.038,.084,.114,.28,paint)
      m.box(.071*j,.707,-.033,.111,.035,.296,steel)
      m.box(.084*j,.768,-.181,.062,.027,.018,trim)
   }
   m.box(0,.8,.074,.221,.048,.152,paint)
   m.box(0,.828,.073,.104,.011,.11,black)
   if(k!==1&&k!==3&&k!==6)continue
   // Face the slot. Follow the road's slope at the two tire patches.
   const a=Math.PI/2-.032-Math.PI,s=Math.sin(a),c=Math.cos(a)
   const X=x-.67*c,Z=z-.67*s
   const front=height(X+.55*c,Z+.55*s),rear=height(X-.55*c,Z-.55*s)
   const tilt=(front-rear)/1.1
   m.frame(X,.117+(front+rear)/2,Z,a)
   const p=([u,h,v=0])=>[u,h+u*tilt,v]
   const wire=(a,b,r,col,n)=>line(p(a),p(b),r,col,n)
   for(const j of [-1,1]){
     const ring=(i,r)=>[.55*j+r*Math.cos(i*Math.PI/14),.335+r*Math.sin(i*Math.PI/14)]
     for(let i=0;i<28;i++){
       wire(ring(i,.306),ring(i+1,.306),.031,black)
       wire(ring(i,.277),ring(i+1,.277),.012,rim,4)
       wire([.55*j,.335,i%2?-.033:.033],ring(i,.272),.003,steel,3)
       if(i>1&&i<13)wire(ring(i,.354),ring(i+1,.354),.027,paint,5)
     }
     wire([.55*j,.335,-.064],[.55*j,.335,.064],j<0?.09:.045,steel,9)
   }
   const crank=[-.064,.3],low=[.118,.39],top=[.387,.849],seat=[-.207,.804]
   for(const j of [-1,1]){
      const back=[-.55,.335,j*.061],front=[.55,.335,j*.059]
      wire(back,crank,.027,paint);wire(back,seat,.019,paint)
      wire(front,[.455,.63,j*.052],.021,steel)
      wire([.455,.63,j*.052],top,.027,paint)
      wire([-.06,.3,.078*j],[-.06,.3+.157*j,.093*j],.013,steel)
      m.box(...p([-.06,.3+.157*j,.142*j]),.11,.036,.103,black)
      wire([-.544,.701,j*.08],back,.012,steel)
      wire([.384,1.034],[.352,1.083,.18*j],.017,steel)
      wire([.352,1.083,.18*j],[.298,1.082,.304*j],.023,black)
      wire([.372,.946,.048*j],[.738,.946,.148*j],.014,steel)
      wire([.73,.944,.148*j],[.703,.764,.121*j],.012,steel)
      for(let i=0;i<4;i++)wire([.47+.062*i,.951,.147*j],[.47+.062*i,.771,.12*j],.007,steel,4)
   }
   for(const y of [.775,.857,.945])wire([.731,y,-.149],[.731,y,.149],.012,steel)
   m.box(...p([.57,.764,0]),.336,.029,.25,black)
   wire(crank,seat,.041,paint,8);wire(crank,low,.046,paint,8)
   wire(low,top,.053,paint,9);wire([.233,.52,-.031],[.36,.742,-.031],.018,trim)
   wire(top,[.384,1.04],.023,steel)
   const h=k===1?.892:.953
   wire(seat,[-.243,h],.024,rim)
   m.ball(...p([-.243,h,0]),.146,.053,.097,black,true)
   m.box(...p([-.54,.713,0]),.354,.077,.191,paint)
   m.box(...p([-.719,.719,0]),.028,.048,.077,'#a83021')
 }
}
