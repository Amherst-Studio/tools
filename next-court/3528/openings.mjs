// TOA09 structure 3528 only. East/up/south metres. Use the stable record
// anchor, including for window groups projecting into the next cell.
// Openings and colours are an interpretation, not a measured elevation.
export const openingDesign3528={
 support:'Town 2009 SWALK_CL endpoints, STRUCTURES deck footprints, and the bronze window finish described in the 2007 record for Village Park.',
 inferred:'The deck contacts suggest sliders. Floor and sill levels, door style, canopy, hardware, glazing sizes, colours and all other openings are estimates.',
 floors:[.58,3.19],
 // SWALK_CL key, east door colour, side of adjacent window along local v.
 entries:[[3242,'#52656c',1],[3243,'#715046',-1],[3244,'#4b6255',-1]],
 // Six attached decks with different measured depths. Wider sliders at
 // the deeper outer landings are a design choice.
 decks:[[3858,1.87],[3856,1.74],[3854,1.87],[3852,1.74],[3851,1.74],[4450,1.87]],
 // Wall segment (from vertex i to i+1), horizontal station along that
 // wall's varying axis, lower width, upper width. This site's north
 // wing steps to the east. Its exposed returns are segments 6 and 22.
 bays:[
  [0,-2.59,1.97,1.66],[0,1.42,1.23,1.23],
  [1,-12.09,1.24,1.24],[5,-4.77,1.14,1.14],[6,1.54,1.56,1.29],
  [7,-2.26,1.08,1.08],[11,6.21,2.20,1.81],[15,14.73,1.23,1.23],
  [16,-6.32,1.91,1.75],[16,-2.52,1.32,1.32],
  [17,12.09,1,1],[19,10.24,1.06,1.06],[19,2.19,1.12,1.12],
  [21,.32,.99,.99],[22,-6.68,1.28,1.28],[23,-7.59,1.07,1.07],[25,-9.56,1.06,1.06]
 ],
 // Small horizontal lights in the deep end of the two outside sheds.
 high:[[0,-2.59,1.62],[16,-6.32,1.62]]
}

const bronze='#6e5c4a',shadow='#302b29',trim='#bfae98',edge='#a28b71'
export function openings(m,record,detail=true){
 const {structure,osm,anchor:[x,y,z],yaw,localRing:ring,attached}=record
 if(structure!==3528||osm!==217241365||ring.length!==26||x!==152.4||z!==-461.4)
    throw Error('Review 3528 opening registration')
 const s=Math.sin(yaw),c=Math.cos(yaw)
 const design=openingDesign3528,[floor,upper]=design.floors
 const source=(id,field)=>{
   const q=attached.find(f=>f.id===id)
   if(!q?.[field]||q[field].length!==2)throw Error('Missing 3528 contact '+id)
   return q[field]
 }
 // Each facade frame faces positive local Z, with horizontal X running
 // from left to right when seen from outdoors. Align to the actual wall.
 function place(i,t,width,contactU){
   const [a,b]=ring[i],[p,q]=ring[(i+1)%ring.length]
   const vertical=Math.abs(p-a)<Math.abs(q-b)
   const f=vertical?(t-b)/(q-b):(t-a)/(p-a)
   const u=a+f*(p-a),v=b+f*(q-b)
   if(Math.min(f,1-f)*Math.hypot(p-a,q-b)<width/2+.25||
      contactU!==undefined&&Math.abs(u-contactU)>.001)throw Error('Review 3528 wall '+[i,t])
   m.frame(x+u*c-v*s,y,z+u*s+v*c,yaw+Math.atan2(b-q,a-p))
 }
 const flat=(a,b,w,h,d,col)=>m.quad([a-w/2,b-h/2,d],[a+w/2,b-h/2,d],
   [a+w/2,b+h/2,d],[a-w/2,b+h/2,d],col)
 const box=(a,b,w,h,back,front,col)=>m.box(a,b,(back+front)/2,w,h,front-back,col)
 function border(b,w,h,inset,from,to,col){
   const edge=(u,v,d)=>[[-u,b-v,d],[u,b-v,d],[u,b+v,d],[-u,b+v,d]]
   const outer=edge(w/2,h/2,from),inner=edge(w/2-inset,h/2-inset,to)
   for(let i=0;i<4;i++){
     const j=(i+1)%4
     m.quad(outer[i],outer[j],inner[j],inner[i],Array.isArray(col)?col[i]:col)
   }
 }
 // 3528 gets its own stable House pane IDs. Drapery, sky and interior
 // lighting use the existing residential shader with no reflection probes.
 let serial=0
 function glass(a,b,w,h,d=.047){
   if(!detail){flat(a,b,w,h,d,'#435056');return}
   const seed=256+(serial++*53+89)%251
   for(const [u,v] of [[0,0],[1,0],[1,1],[1,1],[0,1],[0,0]]){
     m.pos.push(...m.point(a+(u-.5)*w,b+(v-.5)*h,d))
     m.col.push(-8,seed+.002+.996*u,v)
   }
 }
 function surround(b,w,h){
   if(!detail){flat(0,b,w,h,.033,'#8d7c68');return}
   border(b,w+.018,h+.018,.009,.016,.086,'#8f7c66')
   border(b,w,h,.043,.086,.083,trim)
   border(b,w-.086,h-.086,.014,.083,.066,'#796855')
   border(b,w-.114,h-.114,.038,.066,.072,bronze)
   border(b,w-.19,h-.19,.014,.072,.046,[edge,shadow,'#262421',shadow])
 }
 function sash(b,w,h=1.224){
   surround(b,w,h)
   glass(0,b,w-.206,h-.206)
   if(!detail)return
   box(0,b-h*.5-.016,w+.064,.046,.016,.136,trim)
   flat(0,b-h*.5-.051,w+.026,.021,.034,'#756453')
   // Wide groups have fixed central glazing with operable side lights.
   // A raised meeting rail distinguishes the shorter double-hung sashes.
   if(w>1.5){
     for(const a of w>1.86?[-w*.222,w*.222]:[0]){
       box(a,b,.052,h-.184,.041,.081,bronze)
       flat(a+.017,b,.009,h-.19,.084,edge)
     }
     if(h>.8&&w>1.86){
       const q=w*.278-.09
       for(const sign of [-1,1])flat(sign*(w*.222+q*.5),b+.067,q,.036,.067,bronze)
     }
   }else if(h>.8){
      box(0,b+.063,w-.184,.05,.041,.079,bronze)
      flat(0,b+.08,w-.19,.009,.082,edge)
   }
 }
 for(const [wall,t,w,up]of design.bays){
   place(wall,t,Math.max(w,up)+.064)
   sash(floor+1.337,w,w>1.86?1.363:1.225)
   sash(upper+1.186,up,1.216)
 }
 for(const [wall,t,w]of design.high){place(wall,t,w+.064);sash(6.232,w,.549)}
 for(const [i,[id,w]]of design.decks.entries()){
   const [u,v]=source(id,'estimatedDeckAccessUV')
   place([25,23,21,19,19,17][i],v,w,u)
   const b=floor+1.069
   surround(b,w,2.138)
   glass(0,b,w-.206,1.932)
   if(detail){
     const hand=i%2?1:-1
     box(0,b,.062,1.95,.04,.083,bronze)
     flat(hand*.021,b,.011,1.93,.086,edge)
     box(hand*.064,b-.107,.024,.238,.052,.119,'#463b32')
     box(0,floor+.078,w-.129,.069,.039,.095,shadow)
     // Lower track and insect screen pull on the moving leaf.
     flat(-hand*(w-.245)/4,b-.887,(w-.227)/2,.031,.071,'#564839')
     flat(hand*(w*.5-.159),b-.156,.018,.118,.058,edge)
   }
   sash(upper+1.186,w-.18,1.216)
 }
 for(const [i,[id,col,side]]of design.entries.entries()){
   const [u,v]=source(id,'estimatedEntranceUV'),wall=[3,9,13][i]
   place(wall,v,1.86,u)
   const b=floor+1.085
   surround(b,1.127,2.17)
   flat(0,b,.922,1.968,.051,col)
   if(detail){
     // A high half-light with two vertical bars, three fielded panels and
     // latch hardware, mirrored so the headboard lamp faces the landing.
     flat(0,b+.56,.76,.627,.055,shadow)
     glass(0,b+.56,.694,.555,.059)
     for(const hand of [-1,1])box(hand*.117,b+.56,.022,.565,.053,.072,bronze)
     for(let j=0;j<3;j++){
       const h=b+.025-j*.354
       flat(0,h,.698,.292,.056,'#363635')
       flat(0,h-.006,.644,.238,.06,col)
       flat(0,h-.126,.661,.014,.063,'#978771')
     }
     box(side*.397,b-.105,.052,.192,.052,.071,'#b3a084')
     m.rod([side*.397,b-.134,.063],[side*.397,b-.134,.118],.023,.021,'#8f7d64',8)
     m.rod([side*.397,b-.134,.118],[side*.282,b-.134,.118],.013,.012,'#b3a084',8)
     box(0,floor+.142,.886,.057,.047,.068,'#807462')
     // Shallow weather hood with dark coping and two angled knees.
     // Inferred trim stays below the second sill at the east projection.
     box(0,floor+2.313,1.56,.077,.015,.483,trim)
     box(0,floor+2.377,1.614,.054,.012,.52,'#65584d')
     for(const a of [-.62,.62]){
       box(a,floor+2.19,.067,.264,.019,.119,bronze)
       m.rod([a,floor+2.087,.096],[a,floor+2.297,.407],.032,.032,bronze,4)
     }
     const e=side*.822,f=floor+1.74
     box(e,f,.124,.279,.016,.088,bronze)
     box(e,f,.144,.188,.078,.219,'#e4d7b7')
     for(const t of [-1,1])box(e,f+t*.111,.176,.034,.064,.242,shadow)
   }
   sash(upper+1.181,1.185,1.222)
   place(wall,v+side*1.672,1.165)
   sash(floor+1.407,1.092,1.001)
   sash(upper+1.181,1.092,1.222)
 }
 m.frame()
}
export const openings3528=openings
