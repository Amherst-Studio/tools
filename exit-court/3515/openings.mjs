// 497 East Pleasant, TOA09 3515. Adapted from the Village Park window kit.
// Door axes are derived from paths or deck landings. Pane sizes, sill
// levels, the two south/north end clerestories and trim remain estimates.
export const openingDesign3515={
 support:'SWALK_CL wall contacts, the six town deck outlines and the Village Park record for bronze frames and matching trim.',
 inferred:'Thresholds, window count and shape, deck sliders, glazing, woodwork, door colours, lamps and rain hoods. Pad 2363 alone does not establish another door.',
 floors:[.44,3.05],
 // Path ID, front door colour and local v side of adjacent sash.
 entries:[[3321,'#536658',1],[3322,'#52616b',-1],[3255,'#754e43',-1]],
 // Deck ID, slider width. Wider pairs at the two deeper outer decks.
 decks:[[3835,1.88],[3833,1.72],[3831,1.72],[3828,1.72],[3824,1.72],[3820,1.88]],
 sliderWalls:[23,21,21,21,19,17],
 // Ring edge i to i+1, local station along longer axis, lower and upper
 // width. The long west gable here spans three decks, with a south return
 // facing deck 3824. The north and south sheds have unequal setbacks.
 bays:[
  [0,-4.59,2.062,1.72],[0,-.51,1.27,1.27],
  [1,-12.89,1.24,1.24],[5,-4.39,2.27,1.88],[9,4.017,1.11,1.11],
  [10,3.11,1.74,1.48],[11,6.51,1.21,1.21],[15,13.94,1.23,1.23],
  [16,-.782,1.995,1.67],[16,3.015,1.37,1.37],
  [17,11.282,1.06,1.06],[19,9.428,1.08,1.08],[20,-5.615,1.22,1.22],
  [21,.49,1.88,1.69],[21,-8.267,1.08,1.08],[23,-10.174,1.028,1.028]
 ],
 high:[[0,-4.59,1.67,6.302],[16,-.782,1.67,6.302]]
}

const bronze='#6e5c4a',shadow='#302b29',trim='#bfae98',edge='#a28b71'
export function openings(m,record,detail=true){
 const {structure,osm,anchor:[x,y,z],yaw,localRing:ring,attached}=record
 if(structure!==3515||osm!==217241424||ring.length!==24||x!==141.8||z!==-406.5)
    throw Error('Review 3515 opening registration')
 const s=Math.sin(yaw),c=Math.cos(yaw)
 const design=openingDesign3515,[floor,upper]=design.floors
 const source=(id,field)=>{
   const q=attached.find(f=>f.id===id&&f[field])
   if(!q?.[field]||q[field].length!==2)throw Error('Missing 3515 contact '+id)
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
      contactU!==undefined&&Math.abs(u-contactU)>.001)throw Error('Review 3515 wall '+[i,t])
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
 // 3515 gets its own stable House pane IDs. Drapery, sky and interior
 // lighting use the existing residential shader with no reflection probes.
 let serial=60 // 3528 owns the preceding 60 keys in the 256..506 variant.
 function glass(a,b,w,h,d=.047){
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
   if(!detail){
     // Retain the edge which catches the light when the trim switches.
     flat(0,b-h*.5-.016,w+.064,.046,.136,trim)
     return
   }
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
 for(const [wall,t,w,h]of design.high){place(wall,t,w+.064);sash(h,w,.553)}
 for(const [i,[id,w]]of design.decks.entries()){
   const [u,v]=source(id,'estimatedDeckAccessUV')
   place(design.sliderWalls[i],v,w,u)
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
   const [u,v]=source(id,'estimatedEntranceUV'),wall=source(id,'wallEdge')[0]
   place(wall,v,1.86,u)
   const b=floor+1.085
   surround(b,1.127,2.17)
   flat(0,b,.922,1.968,.051,col)
   // Keep the door lights in the same order as the other 55 panes
   // so their shade, light and reflection survive the tile handoff.
   if(detail)flat(0,b+.56,.76,.627,.055,shadow)
   glass(0,b+.56,.694,.555,.059)
   // A squared, open canopy. The 2025 Village Park photo documents
   // the type at this property. Individual projections are inferred.
   box(0,floor+2.308,1.56,.122,.015,.831,trim)
   box(0,floor+2.395,1.614,.052,.012,.87,'#65584d')
   if(detail){
     // A four-pane light, a pair of narrow recessed panels and
     // latch hardware, mirrored so the headboard lamp faces the landing.
     box(0,b+.56,.023,.565,.053,.072,bronze)
     box(0,b+.555,.698,.022,.054,.074,bronze)
     for(const hand of [-1,1]){
       const h=b-.331,a=hand*.181
       flat(a,h,.325,.898,.056,'#393533')
       flat(a,h-.007,.268,.839,.060,col)
       flat(a,h-.429,.288,.015,.063,'#94806a')
       flat(a+.139,h,.009,.848,.063,'#4b3e35')
     }
     box(side*.397,b-.105,.052,.192,.052,.071,'#b3a084')
     m.rod([side*.397,b-.134,.063],[side*.397,b-.134,.118],.023,.021,'#8f7d64',8)
     m.rod([side*.397,b-.134,.118],[side*.282,b-.134,.118],.013,.012,'#b3a084',8)
     box(0,floor+.142,.886,.057,.047,.068,'#807462')
     // Two angled knees clear the door and stay below the upper sill.
     for(const a of [-.62,.62]){
       box(a,floor+2.19,.067,.264,.019,.119,bronze)
       m.rod([a,floor+2.087,.096],[a,floor+2.26,.678],.032,.032,bronze,4)
     }
     const e=side*.799,f=floor+1.74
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
export const openings3515=openings
