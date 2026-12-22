// Additive, interpretive joinery for Cherry 175. Refer to the existing
// panel dimensions in return-home.mjs. No change to walls, apron or physics.
import {height} from '../../graded-height.mjs'

export function garageDetail(m){
 const yaw=-2.851,datum=-12.367
 m.frame(662,datum,-1016,yaw)
 m.frame(...m.point(-9.92,0,.39),yaw)
 const warm='#eee8d8',milk='#faf6eb',ash='#d4cdbb',dust='#b6ae9e'
 const black='#312d29',bronze='#594434',brass='#9e7a4d'
 function corners(x,y,w,h,z){
   return [[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]]
 }
 const face=(x,y,w,h,z,col)=>m.quad(...corners(x,y,w,h,z),col)
 function mould(x,y,profile){
   let last
   for(const [w,h,z,col] of profile){
     const row=corners(x,y,w,h,z)
     if(last)for(let k=0;k<4;k++)m.quad(last[k],last[(k+1)%4],row[(k+1)%4],row[k],col)
     last=row
   }
 }
 // The exterior section of bottom rail is custom-scribed to the drive.
 // Existing fixed section is 132 mm above the drive at the left jamb and
 // below the asphalt at right. Leave it intact behind the weather flap.
 const floor=(u,v)=>{
   const [x,,z]=m.point(u,0,v)
   return height(x,z)+.026-datum
 }
 const rim=.343
 let last
 for(let i=0;i<=36;i++){
   const u=-2.493+4.986*i/36,h=floor(u,rim)
   const row=[[u,h+.004,rim],[u,h+.016,rim+.004],[u,h+.022,rim+.004],
     [u,h+.026,rim+.012],[u,h+.038,rim+.012],[u,-.301,rim+.012],[u,-.291,.33],[u,-.291,.327]]
   if(h+.038>=-.301)throw Error('Recheck fitted shoe on garage 175')
   if(last)for(let j=0;j<7;j++)m.quad(last[j],row[j],row[j+1],last[j+1],
     [black,'#655d51','#938b7c',dust,ash,warm,'#998e7c'][j])
   last=row
 }
 // Short salt and water streaks along the exposed bottom extrusion.
 for(let i=1;i<46;i++){
   const u=-2.461+4.89*i/46,y=floor(u,rim)+.039
   m.tri([u-.019,y,.358],[u+.013,y,.358],[u+.008,y+.004+.013*Math.sin(i*4)**2,.358],
     i%3?'#c1b9aa':'#c7c1b0')
 }
 // Narrow the first course to clear the higher end of the sill. The
 // three upper courses keep their registered centers and widths.
 face(0,-.134,4.984,.314,.327,ash)
 for(let k=0;k<4;k++){
   const y=k?-.208+.513*k:-.158
   for(let i=0;i<6;i++){
     const x=(i-2.5)*.82,cut=k?0:.092
     mould(x,y,[[.75,.344-cut,k?.310:.329],[.724,.318-cut,.337,ash],
       [.691,.285-cut,.339,milk],[.663,.257-cut,.329,'#b8af9f'],
       [.609,.203-cut,.347,warm]])
     face(x,y,.609,.203-cut,.347,[warm,'#ece6d7','#ede6d5'][(k+i*2)%3])
   }
 }
 // Transom sash. Yellow is the engine's dark reflective window finish.
 // Keep the existing opaque backing, with two individual lights per panel.
 for(let i=0;i<6;i++){
   const x=(i-2.5)*.82,y=1.844
   mould(x,y,[[.75,.344,.31],[.717,.311,.342,warm],[.663,.257,.347,milk],
     [.632,.226,.332,'#897c69'],[.622,.216,.332,black]])
   face(x,y,.622,.216,.332,'#ffff00')
   m.box(x,y,.342,.019,.221,.018,warm)
 }
 // Painted casing and narrow vinyl stops. Feet follow the two different
 // shoulder heights, independently of the flat head flashing.
 for(const s of [-1,1]){
   const u=s*2.55,g=floor(u,.18)+.018
   m.box(u,(g+2.141)/2,.241,.11,2.141-g,.167,warm)
   m.box(u,(g+2.141)/2,.334,.095,2.141-g,.02,milk)
   m.box(s*2.496,(g+2.104)/2,.348,.024,2.104-g,.018,'#b2a997')
   m.box(s*2.596,g+.037,.349,.013,.068,.012,dust)
 }
 m.box(0,2.176,.248,5.226,.152,.18,warm)
 m.box(0,2.269,.269,5.284,.043,.228,milk)
 m.box(0,2.302,.27,5.295,.022,.25,'#b6b4a8')
 m.box(0,2.099,.347,5.041,.024,.018,'#928979')
 // Short central draw handle, matching feet and small fixings.
 for(const s of [-1,1]){
   m.box(s*.085,.07,.293,.048,.047,.06,bronze)
   m.rod([s*.085,.07,.32],[s*.085,.07,.374],.013,.011,bronze,7)
   m.box(s*.085,.082,.326,.009,.009,.007,brass)
 }
 m.rod([-.089,.07,.374],[.089,.07,.374],.011,.011,black,8)
 // A pair of cast carriage lamps with warm seeded glass. One compact
 // tapered body per side, no additional light sources or emitters.
 for(const s of [-1,1]){
   const x=s*2.806,y=1.535,v=.223
   m.box(x,y,.056,.159,.278,.064,bronze)
   m.box(x,y,.092,.139,.259,.018,black)
   m.box(x,y+.048,.139,.036,.036,.085,bronze)
   const band=(h,r)=>[[-1,-1],[-1,1],[1,1],[1,-1]].map(([a,b])=>[x+a*r,y+h,v+b*r])
   let last
   for(const [h,r,c]of [[-.18,.01],[-.143,.069,black],[-.124,.07,bronze],[-.118,.062,brass],
      [.096,.083,'#d5bb86'],[.107,.097,bronze],[.12,.102,black],[.185,.031,bronze],[.206,.022,black]]){
     const p=band(h,r)
     if(last)for(let k=0;k<4;k++)m.quad(last[k],last[(k+1)%4],p[(k+1)%4],p[k],c)
     last=p
   }
   m.quad(...last,bronze)
   for(let i=0;i<4;i++)m.rod(band(-.121,.062)[i],band(.102,.083)[i],.009,.01,black,5)
   m.rod([x,y-.12,v+.062],[x,y+.104,v+.083],.005,.006,bronze,5)
   m.rod([x,y+.202,v],[x,y+.246,v],.016,.004,bronze,7)
 }
 return m.frame()
}
