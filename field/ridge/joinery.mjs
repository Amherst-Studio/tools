// 4623. Additive interpretation, not survey evidence for the millwork.
// The armature keeps its own glass, portal dimensions, step tops and drive.
import {record,porch,lot,ground,world,stairs4623} from './house.mjs'

export function joinery(m){
 const {base:Y,yaw}=record
 const frame=(u,v,r=0)=>{
   const [x,z]=world(u,v)
   m.frame(x,Y,z,yaw+r)
 }
 const ivory='#e8e4d7',chalk='#f4f0e3',linen='#d8d2c3',stone='#b1aa9d'
 const cedar='#775243',walnut='#513a31',honey='#9a7052',coffee='#3f302b'
 const iron='#353434',zinc='#716d62',bronze='#594632',brass='#ac8e57'
 const box=(...a)=>m.box(...a)
 const rect=(x,y,w,h,z)=>[[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],
                            [x+w/2,y+h/2,z],[x-w/2,y+h/2,z]]
 const face=(x,y,w,h,z,ink)=>m.quad(...rect(x,y,w,h,z),ink)
 function profile(x,y,w,h,steps){
   let rim
   for(const [cut,z,col] of steps){
     const row=rect(x,y,w-2*cut,h-2*cut,z)
     if(rim)for(let j=0;j<4;j++)m.quad(rim[j],rim[(j+1)%4],row[(j+1)%4],row[j],col)
     rim=row
   }
 }
 // A punched-metal coach light. The recessed pair already has the glass
 // and backplates. The pair outside the garage uses the same dimensions.
 function lantern(x,y,existing){
   const band=(w,d,h,v=.136)=>[[x-w,y+h,v-d],[x-w,y+h,v+d],[x+w,y+h,v+d],[x+w,y+h,v-d]]
   if(!existing){
     box(x,y,.052,.129,.339,.097,iron)
     box(x,y,.143,.147,.24,.12,'#e8cd9a')
     box(x,y+.132,.136,.187,.042,.192,iron)
   }
   box(x,y+.014,.033,.172,.398,.043,zinc)
   box(x,y+.014,.057,.148,.368,.018,iron)
   const rings=[band(.026,.025,-.177),band(.085,.08,-.132),band(.085,.08,-.114),
     band(.079,.073,-.104),band(.079,.073,.106),band(.091,.083,.117),
     band(.104,.098,.145),band(.104,.098,.161),band(.037,.039,.224),band(.027,.026,.244)]
   for(let k=1;k<rings.length;k++)for(let j=0;j<4;j++){
     const A=rings[k-1],B=rings[k],n=(j+1)%4
     if(k===4){
       m.rod(A[j],B[j],.009,.009,iron,5)
     }else m.quad(A[j],A[n],B[n],B[j],[null,iron,bronze,iron,null,iron,bronze,iron,bronze,iron][k])
   }
   m.quad(...rings.at(-1),iron)
   m.quad(...rings[0].slice().reverse(),iron)
   m.rod([x,y-.11,.209],[x,y+.11,.209],.005,.005,bronze,5)
   m.rod([x,y+.242,.136],[x,y+.283,.136],.014,.004,bronze,6)
 }
 // Side door, on the measured garage face. Each of its eight lights keeps
 // its original pane, divided by a single raised glazing bar.
 const {u:axis,v:offset,width:w}=lot.bay
 frame(-offset,axis,Math.PI/2)
 const zero=ground(-offset,axis)+.026
 const floor=(x,z)=>ground(-offset-z,axis+x)+.026
 const edge=w/2
 // Scribe the bottom extrusion to the crossfall of apron 989. Keep the
 // original compressible black backing behind this narrower visible seal.
 let last
 for(let j=0;j<=40;j++){
   const x=(j/40-.5)*w,h=floor(x,.151)
   const loop=[[x,h+.004,.151],[x,h+.024,.158],[x,h+.032,.164],
     [x,h+.044,.164],[x,zero+.079,.164],[x,zero+.091,.145],[x,zero+.149,.145]]
   if(h+.044>=zero+.079)throw Error('Check apron 989 fall and bottom rail')
   if(last)for(let k=0;k<6;k++)m.quad(last[k],loop[k],loop[k+1],last[k+1],
        [iron,zinc,stone,'#c9c3b4',chalk,linen][k])
   last=loop
 }
 for(let row=0;row<5;row++)for(let col=0;col<8;col++){
   const x=(col-3.5)*.602,y=zero+.23+row*.452
   if(row===4){
     profile(x,y,.545,.317,[[0,.103],[.013,.14,ivory],[.025,.142,chalk],[.034,.123,zinc]])
     box(x,y,.132,.019,.252,.021,ivory)
   }else{
     const first=row===0,h=first?.223:.315,shift=first?.018:0
     profile(x,y,.506,h,[[0,.132+shift],[.012,.144+shift,linen],[.025,.155+shift,ivory],
       [.037,.155+shift,chalk],[.049,.133+shift,stone],[.067,.14+shift,linen]])
     face(x,y,.372,h-.134,.14+shift,(row+col)%3?'#e5dfd2':'#e1ddcf')
   }
 }
 for(const s of [-1,1]){
   const x=s*(edge+.061),base=floor(x,.11)+.016,upper=zero+2.299
   box(x,(base+upper)/2,.114,.104,upper-base,.071,ivory)
   box(s*(edge+.007),(base+upper)/2,.152,.027,upper-base,.028,'#b7b1a5')
   box(x,(base+upper)/2,.153,.061,upper-base,.016,chalk)
   lantern(s*(edge+.383),zero+1.766,false)
   box(.089*s,zero+.425,.125,.051,.051,.033,bronze)
   box(.089*s,zero+.425,.164,.021,.022,.062,bronze)
 }
 box(0,zero+.425,.195,.2,.018,.019,iron)
 box(0,zero+2.338,.118,w+.24,.106,.081,ivory)
 box(0,zero+2.404,.136,w+.316,.038,.111,chalk)
 box(0,zero+2.432,.133,w+.348,.021,.143,zinc)
 // The garage gable meets above the offset bay. Center its louvered vent
 // on the peak instead of the door. Each blade slopes down away from siding.
 const peak=record.parts[0][5]-axis,bottom=5.22,rad=.348,mid=bottom+.628
 const arc=(i,r,z)=>[peak+r*Math.cos(i*Math.PI/16),mid+r*Math.sin(i*Math.PI/16),z]
 face(peak,(mid+bottom)/2,2*rad,mid-bottom,.03,iron)
 for(let i=0;i<16;i++){
   m.tri([peak,mid,.03],arc(i,rad,.03),arc(i+1,rad,.03),iron)
   for(const [r,R,a,b,color] of [[rad-.009,rad,.04,.08,linen],[rad,rad+.054,.08,.08,ivory],
     [rad+.054,rad+.063,.08,.067,chalk],[rad+.063,rad+.063,.067,.008,stone]])
     m.quad(arc(i,r,a),arc(i,R,b),arc(i+1,R,b),arc(i+1,r,a),color)
 }
 for(const s of [-1,1])box(peak+s*(rad+.027),mid-.314,.043,.071,.628,.074,ivory)
 box(peak,bottom-.027,.057,.89,.063,.113,linen)
 for(let i=0;i<14;i++){
   const y=bottom+.015+.067*i
   const span=h=>Math.sqrt(rad*rad-Math.max(0,h-mid)**2)
   const a=span(y),b=span(y+.051)
   m.quad([peak-a,y,.073],[peak+a,y,.073],[peak+b,y+.051,.039],[peak-b,y+.051,.039],stone)
 }
 // Walnut entry. Keep hardware inside the depth of a walking-radius check.
 frame(porch.axis,porch.back)
 for(const s of [-1,1]){
   profile(s*.192,1.327,.344,.716,[[0,.135],[.012,.162,honey],[.03,.16,walnut],
     [.042,.173,honey],[.062,.153,coffee],[.078,.163,cedar]])
   face(s*.192,1.327,.188,.56,.163,'#694535')
   box(s*.523,1.87,.129,.088,2.096,.071,ivory)
   box(s*.543,1.87,.168,.026,2.096,.012,chalk)
   box(s*.523,.931,.163,.112,.219,.024,linen)
   box(0,2.228+s*.201,.15,.694,.022,.018,linen)
   lantern(s*1.121,2.42,true)
 }
 profile(0,2.228,.764,.882,[[0,.134],[.011,.169,cedar],[.019,.17,honey],[.036,.146,walnut]])
 box(0,2.938,.108,1.225,.098,.152,ivory)
 box(0,3.003,.113,1.304,.035,.181,chalk)
 box(0,3.029,.106,1.334,.022,.208,stone)
 box(0,.887,.151,.847,.071,.019,bronze)
 box(.369,1.806,.184,.044,.194,.01,bronze)
 m.rod([.369,1.764,.18],[.369,1.764,.208],.022,.014,brass,10)
 m.ball(.369,1.764,.21,.026,.026,.022,brass)
 for(const y of [1.719,1.849])box(.369,y,.192,.009,.009,.01,brass)
 // Portal pilasters outside the surveyed stair extents and small cove
 // beneath the original lintel. Leave the entire 3.3 m opening clear.
 frame(0,0)
 const {l,r,front,head,back}=porch,cx=(l+r)/2
 for(const x of [l-.102,r+.102]){
   const base=ground(x,front+.067)+.042
   box(x,(base+head)/2,front+.037,.132,head-base,.064,ivory)
   box(x,base+.154,front+.048,.177,.308,.091,linen)
   box(x,base+.329,front+.054,.196,.043,.104,chalk)
   box(x,head-.102,front+.046,.163,.121,.085,linen)
   box(x,head-.166,front+.059,.177,.025,.071,chalk)
   box(x,head-.031,front+.059,.194,.037,.11,ivory)
 }
 box(cx,head+.069,front+.083,r-l+.417,.159,.043,ivory)
 box(cx,head+.161,front+.082,r-l+.483,.032,.109,chalk)
 box(cx,head+.185,front+.084,r-l+.526,.022,.143,zinc)
 for(let i=0;i<25;i++)box(cx+(i-12)*.144,head+.114,front+.108,.067,.068,.028,linen)
 for(let i=1;i<22;i++)box(l+i*(r-l)/22,head-.004,(front+back)/2,.009,.011,front-back-.072,linen)
 // Wrapping on the risers only. Keep the authoritative tread planes
 // and their walk contact slots untouched, including the lower step.
 for(const [a,b,,v,top] of stairs4623){
   const n=5
   for(let i=0;i<n;i++){
     const x=a+(b-a)*(i+.5)/n,w=(b-a)/n
     face(x,top-.03,w-.005,.046,v+.0175,i%2?'#cdc5b5':'#d3ccbd')
     face(x,top-.073,w-.006,.026,v+.003,i%2?'#867e71':'#938a7e')
   }
 }
 return m.frame()
}
