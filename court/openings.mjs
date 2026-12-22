// TOA09 3531. Coordinates are local metres [u,v]. Entries project the ends
// of SWALK_CL onto the east wall. Sliders use the centre of each DECK
// attachment. The April 2007 approval describes bronze frames. All sizes,
// elevations, window arrangements, colours and door details are inferred.
export const courtOpenings={
 evidence:'Town TOA09 SWALK_CL and STRUCTURES. See 497 record and ZBA FY2007-00024.',
 inferred:'Window layout, deck access, door style, trim and floor levels. No unit-specific details.',
 floors:[.39,3],
 inferredDoorColours:['#3d5650','#664739','#475660'],
 // id, u, v
 entries:[[3245,.4786,-8.98],[3246,4.2429,.47],[3324,4.24275,11.797]],
 decks:[[3861,-8.8512,-5.246],[3859,-4.57335,-1.925],[3857,-5.1125,4.395],[3853,-4.57355,14.218]],
 // face, local u, local v, nominal width. Keep the projection returns clear.
 bays:[
  ['N',-6.24,-13.5108,2.02],['N',-2.58,-13.5108,1.34],
  ['S',-2.65,15.8931,1.72],['S',1.08,15.8931,1.32],
  ['S',-6.98,-3.72765,1.36],
  ['E',-.59115,-12.24,1.18],['E',-.59115,-5.02,1.18],
  ['E',3.0759,-2.54,1.21],['E',3.07585,5.98,2.02],['E',3.0756,14.55,1.21],
  ['W',-8.4276,-11.24,2.04],['W',-8.8512,-7.83,1.12],
  ['W',-5.1125,8.21,2.05],['W',-4.57355,11.98,.99]
 ],
 high:[['N',-6.24,-13.5108,1.62],['S',-2.65,15.8931,1.48]]
}
const trim='#bfae98',bronze='#655447',oxide='#423a32',shade='#2e2b28',highlight='#9c8b74'
const turns={N:Math.PI,S:0,E:-Math.PI/2,W:Math.PI/2}
export function openings(m,record,detail){
 if(record.structure!==3531||record.localRing.length!==26)throw Error('Review 3531 opening anchors')
 const {anchor:[x,y,z],yaw}=record,c=Math.cos(yaw),s=Math.sin(yaw)
 const place=(face,u,v)=>m.frame(x+u*c-v*s,y,z+u*s+v*c,yaw+turns[face])
 const flat=(a,b,w,h,d,color)=>m.quad([a-w/2,b-h/2,d],[a+w/2,b-h/2,d],
   [a+w/2,b+h/2,d],[a-w/2,b+h/2,d],color)
 const beam=(a,b,w,h,front,back,col)=>m.box(a,b,(front+back)/2,w,h,front-back,col)
 // Four tapered returns and four face strips. The narrow dark channel
 // between bronze extrusion and glazing remains visible at street height.
 const rim=(b,w,h,sw,sh,front,depth,color)=>{
  const loop=(x,y,d)=>[[-x,b-y,d],[x,b-y,d],[x,b+y,d],[-x,b+y,d]]
  const p=loop(w/2,h/2,front),q=loop(w/2-sw,h/2-sh,depth)
  for(let i=0;i<4;i++){
    const j=(i+1)%4
    m.quad(p[i],p[j],q[j],q[i],Array.isArray(color)?color[i]:color)
  }
 }
 let id=67
 function pane(a,b,w,h,d=.042){
   if(!detail){flat(a,b,w,h,d,'#465357');return}
   const key=(id++*37)%251
   // House variant of MarketGlass, shared with existing neighbourhoods.
   // One integer ID per opening, normalized UVs for drapes and blinds.
   for(const [u,v] of [[0,0],[1,0],[1,1],[1,1],[0,1],[0,0]]){
     m.pos.push(...m.point(a+(u-.5)*w,b+(v-.5)*h,d))
     m.col.push(-8,key+.001+.998*u,v)
   }
 }
 function casing(b,w,h){
   if(!detail){flat(0,b,w,h,.032,'#9e907c');return}
   rim(b,w+.02,h+.02,.01,.01,.015,.084,'#8b7b68')
   rim(b,w,h,.05,.05,.084,.084,trim)
   rim(b,w-.10,h-.10,.006,.006,.084,.066,'#887867')
   rim(b,w-.112,h-.112,.047,.047,.066,.07,bronze)
   rim(b,w-.206,h-.206,.016,.016,.07,.041,[highlight,oxide,shade,oxide])
 }
 function window(b,w,h=1.25){
   casing(b,w,h)
   pane(0,b,w-(detail ? .226 : .145),h-(detail ? .226 : .145))
   if(!detail)return
   beam(0,b-h/2-.013,w+.077,.055,.136,.017,trim)
   flat(0,b-h/2-.048,w+.037,.022,.035,'#6c6055')
   beam(0,b+h/2-.002,w+.052,.034,.108,.019,'#bbad95')
   if(w>=1.55){
     for(const a of (w>1.94?[-w*.223,w*.223]:[0])){
       beam(a,b,.05,h-.20,.076,.038,bronze)
       flat(a+.017,b,.008,h-.205,.079,highlight)
     }
   }
   if(h>.8){
     beam(0,b+.012,w-.2,.04,.078,.034,bronze)
     flat(0,b+.026,w-.205,.008,.081,highlight)
   }
 }
 const [floor,upper]=courtOpenings.floors
 for(const [face,u,v,w] of courtOpenings.bays){
   place(face,u,v)
   window(floor+1.347,w)
   window(upper+1.281,w>1.9?1.79:w,1.22)
 }
 for(const [face,u,v,w] of courtOpenings.high){
   place(face,u,v)
   window(6.09,w,.52)
 }
 for(const [,u,v] of courtOpenings.decks){
   place('W',u,v)
   const b=floor+1.058
   casing(b,1.76,2.116)
   pane(0,b,1.54,1.89)
   if(detail){
     beam(0,b,.059,1.921,.077,.037,bronze)
     flat(.015,b,.012,1.902,.081,highlight)
     beam(-.052,b-.107,.024,.233,.115,.036,'#383736')
     beam(0,floor+.08,1.641,.091,.076,.033,oxide)
   }
   window(upper+1.281,1.53,1.22)
 }
 const doors=courtOpenings.inferredDoorColours
 for(const [i,[,u,v]] of courtOpenings.entries.entries()){
   place('E',u,v)
   const b=floor+1.082
   casing(b,1.133,2.164)
   flat(0,b,.908,1.95,.046,doors[i])
   if(detail){
     // Painted door stiles, a glazed light, recessed lower panels and
     // a lockset recessed into the latch stile. No identification plates.
     flat(0,b+.444,.712,.806,.049,oxide)
     pane(0,b+.444,.636,.728,.055)
     beam(0,b+.444,.028,.761,.068,.048,bronze)
     beam(0,b+.444,.678,.028,.071,.049,bronze)
     for(const a of [-.186,.186]){
       flat(a,b-.461,.335,.718,.049,'#303637')
       flat(a,b-.464,.292,.668,.052,doors[i])
       flat(a,b-.796,.29,.015,.056,'#817a67')
     }
     beam(.373,b-.134,.061,.198,.071,.043,'#a59170')
     m.rod([.373,b-.149,.067],[.373,b-.149,.118],.022,.021,'#847352',8)
     m.rod([.373,b-.149,.118],[.267,b-.149,.118],.012,.013,'#b79e78',8)
     beam(0,floor+.149,.875,.074,.052,.043,'#8a8170')
     // Small cantilevered hood and a daylight fixture made from opaque
     // swatches. No additional realtime lights or emissive surfaces.
     beam(0,floor+2.319,1.574,.096,.574,.01,trim)
     beam(0,floor+2.387,1.637,.046,.61,.006,'#554f44')
     for(const a of [-.628,.628]){
       beam(a,floor+2.175,.066,.296,.126,.02,bronze)
       m.rod([a,floor+2.047,.106],[a,floor+2.298,.432],.034,.034,bronze,4)
     }
     const a=.837,l=floor+1.751
     beam(a,l,.127,.239,.094,.016,bronze)
     beam(a,l,.148,.199,.214,.083,'#d9cfb1')
     for(const j of [-1,1])beam(a,l+.111*j,.188,.026,.233,.076,oxide)
   }
   window(upper+1.283,1.076,1.171)
   const a=i===2?1.673:-1.689
   place('E',u,v-a)
   window(floor+1.377,1.071,1.188)
   window(upper+1.28,1.071,1.19)
 }
 m.frame()
}
