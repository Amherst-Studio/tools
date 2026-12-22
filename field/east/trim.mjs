// 4571 street-side millwork, original detailing for the surveyed openings.
// All coordinates are metres. In a wall frame +Z faces outside the building.
// Exterior finishes, lamps and sash styles are an interpretation of the
// previous game house, not surveyed attributes of the occupants' home.
import {height} from '../../graded-height.mjs'
import {pane} from '../../loop-detail.mjs'

export function trim4571(m,record,openings,detail=true){
 const {x,z,base,yaw}=record,c=Math.cos(yaw),s=Math.sin(yaw)
 const world=(u,v)=>[x+u*c-v*s,z+u*s+v*c]
 const grade=(u,v)=>height(...world(u,v))-base
 function at(u,v,y=0,a=0){
   const [p,q]=world(u,v)
   m.frame(p,base+y,q,yaw+a)
 }
 const white='#eeeadd',milk='#f9f7ed',linen='#dbd6c8',shade='#b5b5aa'
 const metal='#776f63',soot='#2c2c2f',zinc='#939593',sand='#c3b9a3'
 const indigo='#283546',cedar='#583933',dark='#34211e',edge='#885c45'
 const bronze='#594a39',brass='#ad8753',honey='#dbc288'
 // The saturated yellow code is the uncurtained metallic-glass material.
 const smoked='#ffff00'
 const box=(...a)=>m.box(...a)
 const rect=(u,h,w,b,v)=>[[u-w/2,h-b/2,v],[u+w/2,h-b/2,v],[u+w/2,h+b/2,v],[u-w/2,h+b/2,v]]
 const face=(u,h,w,b,v,col)=>m.quad(...rect(u,h,w,b,v),col)
 // Rectangular bands run counterclockwise from the outside face to the clear
 // opening. Negative depth is inside the 163 mm wall, positive outside.
 function mould(u,h,w,b,profile){
   let prev
   for(const [reveal,v,color] of profile){
     if(2*reveal>=Math.min(w,b))throw Error('4571 closed trim '+[w,b,reveal])
     const next=rect(u,h,w-2*reveal,b-2*reveal,v)
     if(prev)for(let j=0;j<4;j++)m.quad(prev[j],prev[(j+1)%4],next[(j+1)%4],next[j],color)
     prev=next
   }
 }
 // An extruded convex profile of a sill or stop. Trace y,z from the
 // underside out to the nose, up the eased arris and back toward the wall.
 function timber(l,r,profile,col){
   const row=u=>profile.map(([y,v])=>[u,y,v])
   const a=row(l),b=row(r)
   for(let i=0;i<a.length;i++){
     const n=(i+1)%a.length
     m.quad(a[i],b[i],b[n],a[n],profile[i][2]||col)
   }
   for(let i=1;i<a.length-1;i++){
     m.tri(a[0],a[i],a[i+1],col)
     m.tri(b[0],b[i+1],b[i],col)
   }
 }
 function sash(o){
   const {w,h}=o,high=o.y>3,street=Math.abs(o.a)<.03
   const half=w/2,rail=h*.5
   // One continuous room per window. Muntins and stepped meeting rails
   // divide the glass in front to avoid repeating a blind on every light.
   const tint=street?white:linen
   face(0,rail,w+.005,h+.005,-.145,indigo)
   pane(m,0,rail,-.067,w-.082,h-.082)
   mould(0,rail,w+.122,h+.122,detail?
     [[0,.009],[0,.047,shade],[.009,.056,tint],[.052,.056,tint],
      [.059,.044,milk],[.069,.044,linen],[.069,-.036,shade],
      [.105,-.036,tint],[.111,-.043,milk],[.111,-.074,'#414748']]:
     [[0,.012],[0,.049,shade],[.111,.049,tint],[.111,-.074,shade]])
   // The lower sash runs in the outer track. All four corners of each
   // glazed assembly are filled by the surrounding profiled jambs.
   const clear=w-.089
   if(detail){
     for(const sign of [-1,1]){
       box(sign*(half-.029),h*.25,-.017,.041,h*.5,.044,tint)
       box(sign*(half-.03),h*.75,-.041,.035,h*.5,.027,tint)
     }
     box(0,.034,-.016,clear,.063,.047,white)
     box(0,h-.033,-.034,clear,.051,.028,linen)
     timber(-half-.083,half+.083,[[-.083,.013,shade],[-.083,.131],[-.068,.148],
       [-.027,.148,milk],[-.009,.013]],linen)
     box(0,-.086,.098,w+.11,.014,.025,shade)
     box(0,h+.061,.047,w+.144,.045,.097,white)
     box(0,h+.091,.058,w+.167,.017,.109,metal)
   }
   box(0,rail,-.016,clear,.061,.066,tint)
   if(detail)box(0,rail+.026,.015,clear,.01,.016,milk)
   const panes=w>.90?3:2
   for(const side of [-1,1]){
     const depth=side<0?-.012:-.035,y=rail+side*h*.25
     for(let k=1;k<panes;k++){
       const x=clear*(k/panes-.5)
       if(detail)box(x,y,depth,.021,h*.5-.078,.021,tint)
       else face(x,y,.023,h*.5-.078,.006,tint)
     }
     if(h>1.06){
       if(detail)box(0,y,depth+.009,clear,.023,.019,tint)
       else face(0,y,clear,.023,.009,tint)
     }
   }
   if(detail&&street&&!high){
     // Two sash lifts on the ground-floor street lights.
     for(const k of [-1,1])box(k*w*.26,.048,.012,.074,.013,.016,metal)
   }
 }
 // Blown amber glazing and lantern ribs, rolled cap and tapered crown.
 // These are shaded objects with no dynamic light or emission.
 function lamp(x,y,r){
   const pt=(u,h,v)=>[x+u*r,y+h*r,v*r]
   const ring=(z,h,v)=>[[-z,-z],[-z,z],[z,z],[z,-z]].map(([a,b])=>pt(a,h,b+v))
   const slice=[[.021,-.214],[.089,-.153],[.089,-.133],[.081,-.124],
                [.09,.112],[.109,.119],[.109,.145],[.038,.208],[.024,.225]]
   const bands=slice.map(([z,h])=>ring(z,h,.166))
   box(x,y,.048,.151*r,.332*r,.087,soot)
   box(x,y+.042*r,.109*r,.052*r,.057*r,.105*r,bronze)
   if(!detail){box(x,y,.159*r,.17*r,.28*r,.172*r,honey);return}
   box(x,y,.041,.175*r,.375*r,.055,bronze)
   for(let i=1;i<bands.length;i++){
     const a=bands[i-1],b=bands[i]
     for(let j=0;j<4;j++){
       const n=(j+1)%4
       m.quad(a[j],a[n],b[n],b[j],[null,soot,bronze,brass,honey,bronze,soot,'#494037',soot][i])
       if(i===4)m.rod(a[j],b[j],.01*r,.011*r,soot,6)
     }
   }
   m.quad(...bands.at(-1),soot)
   m.quad(...bands[0].slice().reverse(),bronze)
   m.rod(pt(0,.217,.166),pt(0,.259,.166),.017*r,.005*r,bronze,7)
   for(const k of [-1,1])m.rod(pt(k*.08,-.126,.249),pt(-k*.088,.111,.258),.0045*r,.0045*r,bronze,5)
 }
 function entry({w,h}){
   // An insulated lower rail, four raised panels and a glazed nine-light
   // head, recessed enough for the handle to remain behind the porch posts.
   const leaf=w-.128,X=leaf*.218
   face(0,h/2,w+.002,h+.002,-.142,dark)
   box(0,h*.5,-.081,leaf+.012,h-.068,.052,cedar)
   for(const sign of [-1,1]){
     const k=sign*(w/2-.025)
     box(k,h/2,-.04,.086,h,.156,linen)
     box(sign*(w/2+.043),h/2,.037,.116,h,.06,white)
     box(sign*(w/2+.086),h/2,.069,.017,h,.018,linen)
     if(detail){
       for(const u of [.014,.035,.056])
          box(sign*(w/2+u),h/2,.069,.007,h-.28,.009,shade)
       box(sign*(w/2+.043),.122,.069,.124,.241,.026,linen)
       box(sign*(w/2+.043),h-.018,.066,.138,.096,.032,linen)
     }
     lamp(sign*(w/2+.261),1.683,.855)
     for(const y of [.364,.827]){
       if(detail)mould(sign*X,y,.411,.404,[[0,-.057],[.018,-.038,edge],[.029,-.038,cedar],
           [.038,-.053,dark],[.047,-.053,dark],[.065,-.037,'#795341']])
       face(sign*X,y,.281,.274,-.037,'#573731')
     }
   }
   const cy=1.55
   if(detail)mould(0,cy,.857,.857,[[0,-.056],[.019,-.04,edge],[.033,-.041,cedar],[.047,-.05,dark]])
   face(0,cy,.768,.768,-.049,smoked)
   for(const s of [-1,1]){
     box(0,cy+.128*s,-.039,.775,.023,.023,cedar)
     box(.128*s,cy,-.035,.024,.775,.026,cedar)
   }
   box(0,.031,-.009,w,.054,.163,metal)
   box(0,.065,-.053,leaf-.015,.088,.017,bronze)
   box(0,h-.013,-.039,w,.094,.146,linen)
   box(0,h+.054,.04,w+.228,.106,.102,white)
   box(0,h+.123,.055,w+.301,.037,.152,linen)
   box(0,h+.147,.055,w+.318,.018,.167,metal)
   const k=leaf*.419
   box(k,1.069,-.043,.074,.238,.028,brass)
   if(detail){
     for(const y of [.983,1.167])box(k,y,-.024,.009,.009,.013,bronze)
     m.rod([k,1.048,-.034],[k,1.048,.017],.029,.021,bronze,10)
     m.rod([k,1.132,-.035],[k,1.132,-.016],.022,.021,metal,9)
     box(k,1.132,-.013,.009,.014,.008,soot)
   }
   m.ball(k,1.048,.031,.034,.034,.027,brass)
 }
 function garage(o){
   const {w,h,u,v,y}=o,W=w/2,pitch=w/8,H=h/4
   // Match the dark return inside the reveal. A rubber bead follows
   // driveway 1078, including the change in grade across the opening.
   const floor=(i,q)=>grade(u+i,v+q)+.026-y
   const N=detail?36:12
   let prev
   for(let k=0;k<=N;k++){
     const x=(k/N-.5)*w,Y=floor(x,.059)
     if(Y+.045>=.131)throw Error('4571 garage base above bottom panel')
     const next=[[x,Y+.004,.059],[x,Y+.022,.067],[x,Y+.031,.073],
        [x,Y+.043,.073],[x,.127,.073],[x,.136,.053],[x,.136,-.008]]
     if(prev)for(let j=0;j<6;j++)m.quad(prev[j],next[j],next[j+1],prev[j+1],
        [soot,metal,zinc,'#c3bfaf',white,shade][j])
     prev=next
   }
   face(0,(h+.072)/2,w+.004,h-.072,-.063,soot)
   for(let j=0;j<4;j++){
     const base=j===0?.126:j*H+.009,top=(j+1)*H-.008,b=top-base
     const cy=(base+top)/2
     box(0,cy,-.024,w-.012,b,.07,'#dfdbd0')
     for(let i=0;i<8;i++){
       const k=(i-3.5)*pitch
       if(j===3){
         // Two garage lights per panel. Only these use the uncurtained
         // material, never the adjacent house's residential shade shader.
         if(detail)mould(k,cy,pitch-.074,b-.106,[[0,.01],[.015,.043,linen],
           [.027,.049,milk],[.039,.049,white],[.049,.021,metal]])
         face(k,cy,pitch-.168,b-.199,.02,smoked)
         box(k,cy,.032,.029,b-.187,.026,white)
       }else{
         const width=pitch-.069,depth=b-.084
         if(detail)mould(k,cy,width,depth,[[0,.01],[.019,.029,white],[.031,.03,milk],
           [.044,.016,shade],[.063,.018,linen],[.082,.038,white]])
         face(k,cy,width-.164,depth-.164,.038,i%3?'#eeeadd':'#e9e4d7')
       }
     }
   }
   for(const s of [-1,1]){
     const base=floor(s*W,.048)+.018,Y=(h+base)/2
     box(s*(W-.001),Y,.011,.062,h-base,.158,'#b9b4a7')
     box(s*(W+.061),Y,.051,.115,h-base,.072,white)
     box(s*(W+.06),Y,.095,.078,h-base,.02,milk)
     box(s*(W-.014),Y,.098,.031,h-base,.021,sand)
     box(.123*s,.809,.04,.046,.047,.058,bronze)
     box(.123*s,.809,.086,.021,.027,.049,soot)
     lamp(s*(W+.336),h-.355,1.01)
   }
   box(0,.809,.111,.271,.022,.02,soot)
   box(0,h-.007,.004,w+.147,.083,.193,linen)
   box(0,h+.062,.053,w+.278,.103,.085,white)
   box(0,h+.122,.073,w+.33,.03,.131,milk)
   box(0,h+.144,.079,w+.354,.018,.158,metal)
 }
 // The old portico motif narrowed to the new stairs. Post plinths sit on
 // the 216 mm tread. The canopy and rails stay out of the crossing path.
 function portico(o){
   const axis=4.543-o.v,h=3.089,z=1.125
   at(o.u,o.v)
   const pitch=.157
   const tile=(x,v,dy=0)=>[x,h+.15+pitch*(z-v)+dy,v]
   const l=-.923,r=.923
   m.quad(tile(l,0),tile(l,z),tile(r,z),tile(r,0),'#51525a')
   m.quad([r,h,0],[r,h,z],[l,h,z],[l,h,0],linen)
   for(const sign of [-1,1]){
     const a=.59*sign
     box(a,(h+.216)/2,axis,.112,h-.216,.112,white)
     box(a,.321,axis,.138,.21,.138,linen)
     box(a,h-.098,axis,.138,.196,.138,white)
     if(detail){
       for(const y of [.429,.464,h-.184,h-.161,h-.05])box(a,y,axis,.138,.019,.138,milk)
       box(a,h-.074,axis,.19,.099,.175,linen)
       box(a,h-.016,axis,.233,.034,.225,white)
     }
     const edge=sign===1?r:l
     const q=[[edge,h,0],tile(edge,0),tile(edge,z),[edge,h,z]]
     if(sign===-1)q.reverse()
     m.quad(...q,linen)
     box(edge-sign*.024,h+.039,z/2,.064,.078,z,white)
     box(edge-sign*.012,h+.116,z/2,.036,.016,z,shade)
     m.rod(tile(edge,0),tile(edge,z),.018,.018,metal,5)
     const start=.046,end=4.756-o.v
     const cap=t=>1.427-.332*t
     // A single descending handrail and a baluster for each short span.
     // Stop the front ends just beyond each post. No rail across the steps.
     for(const t of [.096,.241,.377,.492,.616,.714,.969]){
       const y=t+o.v>=4.657?.085:t+o.v>=4.417?.216:t+o.v>=4.177?.348:.48
       box(a,(y+cap(t))/2,t,.041,cap(t)-y,.041,white)
     }
     const strip=(d,w,color)=>{
       const row=t=>[[a-w,t],[a+w,t]].map(([u,v])=>[u,cap(t)+d,v])
       const [p,q]=row(start),[s,t]=row(end)
       m.quad(p,s,t,q,color)
     }
     strip(.042,.034,milk)
     for(let j of [-1,1]){
       const P=(t,d)=>[a+.034*j,cap(t)+d,t]
       const pts=[P(start,-.019),P(start,.042),P(end,.042),P(end,-.019)]
       if(j<0)pts.reverse()
       m.quad(...pts,linen)
     }
     box(a,cap(end)+.011,end,.068,.061,.008,white)
     box(a,cap(start)+.011,start,.068,.061,.008,white)
   }
   box(0,h+.068,z,1.857,.143,.056,white)
   box(0,h+.144,z+.017,1.906,.031,.091,metal)
   if(detail){
     box(0,h+.093,z+.034,1.872,.026,.023,milk)
     for(let i=-5;i<=5;i++){
       const u=i*.149
       box(u,h-.002,.567,.012,.007,1.092,shade)
     }
     for(let i=-3;i<=3;i++)m.rod(tile(i*.253,.024,.005),tile(i*.253,z-.024,.005),.009,.009,'#686971',5)
   }
 }
 // Wrap the six exposed corners independently, retaining the 47 mm jog
 // in the rear projection. Inside returns stay clear of the garage roof.
 function corners(){
   at(0,0)
   const ring=record.outline
   for(const [i,k,rear] of [[0,0,true],[2,0,true],[4,1,true],[5,1,false],[7,0,false],[8,0,false]]){
     const [u,v]=ring[i]
     const axis=([x,z])=>{const n=Math.hypot(x-u,z-v);return [(x-u)/n,(z-v)/n]}
     const A=axis(ring[(i+1)%ring.length]),B=axis(ring[(i+ring.length-1)%ring.length])
     const P=(a,b,y)=>[u+a*A[0]+b*B[0],y,v+a*A[1]+b*B[1]]
     const soffit=eave(k,rear? -1:1)-.142
     const start=Math.max(k?.210:.360,grade(u,v)+.079)
     const profile=[[.107,.005],[.107,-.039],[.097,-.048],[-.038,-.048],
       [-.048,-.038],[-.048,.097],[-.039,.107],[.005,.107]]
     const row=h=>profile.map(([a,b])=>P(a,b,h))
     const lo=row(start),hi=row(soffit-.095)
     for(let j=0;j<7;j++){
       m.quad(lo[j],lo[j+1],hi[j+1],hi[j],[shade,linen,white,milk,white,linen,shade][j])
       m.tri(P(.004,.004,start),lo[j+1],lo[j],shade)
       m.tri(P(.004,.004,soffit-.095),hi[j],hi[j+1],white)
     }
   }
 }
 const slopes=[[.588758356,.586558237],[.57477159,.572973871]]
 function eave(k,q){
   const [,t,,b,,ridge,peak]=record.parts[k],v=q===1?b:t
   return peak-slopes[k][q===1?1:0]*(Math.abs(v-ridge)+.235)
 }
 // K-profile gutters at the two measured, differently pitched eaves.
 // Position under the slope extended 235 mm, aligned with the fascia.
 function rainware(){
   for(const [k,[l,t,r,b]] of record.parts.entries()){
     for(const q of [-1,1]){
       const v=q===1?b:t,tangent=q===1?0:Math.PI
       const y=eave(k,q)
       const lo=l-(k?0:.205),hi=r+.205
       const u0=(hi+lo)/2,w=(hi-lo)/2
       const size=r-l,mid=(l+r)*.5
       at(mid,v,0,tangent)
       box(0,y-.207,.029,size+.087,.125,.047,white)
       box(0,y-.272,.046,size+.094,.019,.043,linen)
       at(u0,v,0,tangent)
       timber(-w,w,[[y-.129,.237,shade],[y-.129,.301],[y-.095,.351],
            [y-.054,.366],[y-.031,.366,metal],[y-.031,.237,shade]],linen)
       box(0,y-.041,.369,2*w,.021,.013,white)
       if(detail){
         const n=Math.ceil(w*2/1.3)
         for(let i=0;i<n;i++)box(w*((i+.5)*2/n-1),y-.087,.342,.022,.087,.021,shade)
       }
       const ends=k?[r-.158]:[l+.165,r-.192]
       for(const u of ends){
         const x=(u-u0)*q,foot=grade(u,v+q*.34)+.159
         const pts=[[x,y-.108,.291],[x,y-.253,.291],
                     [x,y-.489,.088],[x,foot+.185,.088],[x,foot,.34]]
         for(let i=1;i<pts.length;i++)m.rod(pts[i-1],pts[i],.054,.054,linen,8)
         for(const [x,h,d] of pts.slice(1,-1))box(x,h,d,.104,.066,.104,white)
         if(detail)for(let i=1;i<=3;i++)box(x,foot+(y-foot-.37)*(i-.5)/3,.079,.126,.026,.136,shade)
       }
     }
   }
 }
 if(record.townStructure!==4571||openings.length!==30||record.parts.length!==2)
   throw Error('Check 4571 wall, reveal and gutter alignment')
 for(const o of openings){
   at(o.u,o.v,o.y,o.a)
   if(o.type==='window')sash(o)
   else if(o.type==='door'){entry(o);portico(o)}
   else if(o.type==='garage')garage(o)
   else throw Error('Unknown 4571 opening')
 }
 corners()
 rainware()
 return m.frame()
}
