// Original parked vehicle exteriors. Coordinates in meters, nose toward -Z.
// All six versions share a wheel and trim kit and each fits one draw batch.
import {Model} from '../src/models.js'
const variants=[
 // paint, body, roof height, greenhouse end, belt height, overhang, half track
 ['#e2ded4','sedan',1.48,.81,.919,2.32,.928],
 ['#3c4947','estate',1.617,1.654,1.003,2.284,.935],
 ['#425b76','hatch',1.508,1.128,.901,2.019,.889],
 ['#9b9a99','pickup',1.764,.69,1.11,2.49,.984],
 ['#23282d','saloon',1.416,.86,.932,2.395,.946],
 ['#853b31','utility',1.791,1.497,1.091,2.33,.974]
]
const glass='#27333c',trim='#25272b',bright='#cccac3',tire='#202025',alloy='#999996'
export function parkedVehicle(id){
 const [paint,style,roof,tail,waist,extent,w]=variants[id],m=new Model()
 const pickup=style==='pickup',tall=pickup||style==='utility',wagon=tall||style==='estate'
 const radius=tall?.377:.334,forward=-extent*.61,back=extent*(pickup?.659:.596)
 const frontGlass=-(tall?1.014:1.146),rearGlass=pickup?.87:wagon?extent-.219:style==='hatch'?1.76:1.636
 const frontRoof=frontGlass+(tall?.508:.656),ox=w-.123,top=w-.267
 const chrome=id===4||id===0||pickup?bright:'#606365'
 const quad=(...p)=>m.quad(...p),box=(...p)=>m.box(...p),rail=(a,b,r,c)=>m.rod(a,b,r,r,c,6)
 function wheel(side,z){
   // Bead, sidewall, machined rim and five slanted split spokes.
   const levels=[[w-.21,radius*.881],[w-.163,radius],[w-.038,radius],[w-.005,radius*.917],[w+.002,radius*.691],[w-.012,radius*.644],[w-.024,.003]]
   const pt=(angle,[x,r])=>[side*x,radius+Math.cos(angle)*r,z+Math.sin(angle)*r]
   for(let j=0;j<20;j++){
     const a=j*Math.PI/10,b=(j+1)*Math.PI/10
     for(let k=1;k<levels.length;k++){
       const prev=levels[k-1],next=levels[k]
       const p=[pt(a,prev),pt(b,prev),pt(b,next),pt(a,next)]
       if(side<0)p.reverse()
       quad(...p,k===5?alloy:k===6?'#34353a':tire)
     }
   }
   for(let j=0;j<5;j++){
     let a=j*Math.PI*.4
     const P=(t,r)=>pt(t,[w+.008,r*radius])
     for(let sign of [-1,1]){
       const c=a+sign*.16
       quad(P(a-.29,.134),P(c-.087,.649),P(c+.077,.649),P(a+.27,.134),id===4?'#5c6068':bright)
     }
   }
   m.rod([side*(w+.003),radius,z],[side*(w+.015),radius,z],.081,.069,alloy,12)
   m.rod([side*(w+.015),radius,z],[side*(w+.022),radius,z],.07,0,chrome,12)
 }
 // A continuous beltline runs over real wheel openings. End stations
 // round off in plan so the lamps and bumpers wrap around the corners.
 const stations=[]
 const create=(z,low=.19,shrink=0,drop=0)=>stations.push([z,low,shrink,drop])
 create(-extent,.245,.155,.186);create(-extent+.076,.224,.056,.118);create(-extent+.21,.194,.009,.064)
 for(let axle of [forward,back]){
   const out=radius+.065
   create(axle-out-.018,.195)
   for(let j=0;j<=10;j++){
     const a=Math.PI*j/10
     create(axle-out*Math.cos(a),radius+out*Math.sin(a))
   }
   create(axle+out+.018,.191)
   if(axle===forward)create(.054)
 }
 create(extent-.209,.196,.007,.012);create(extent-.063,.232,.077,.043);create(extent,.251,.165,.066)
 stations.sort((a,b)=>a[0]-b[0])
 const base=[]
 for(const [z,low,shrink,drop] of stations){
   const width=w-shrink,cap=waist-drop
   const q=[[-width+.074,low,z],[-width+.018,low+.046,z],[-width+.003,Math.max(low+.061,cap-.157),z],[-width+.037,cap-.052,z],[-width+.116,cap,z],[0,cap+.026,z]]
   const p=q.concat(q.slice(0,-1).reverse().map(([x,y,z])=>[-x,y,z]))
   if(base.length){
     const prev=base.at(-1)
     for(let i=0;i<10;i++)quad(prev[i],p[i],p[i+1],prev[i+1],(i===0||i===9)&&tall?trim:paint)
   }else for(let i=1;i<p.length-1;i++)m.tri(p[0],p[i],p[i+1],paint)
   base.push(p)
 }
 const last=base.at(-1)
 for(let i=1;i<last.length-1;i++)m.tri(last[0],last[i+1],last[i],paint)
 box(0,.279,0,w*1.68,.214,extent*1.84,trim)
 // Four sides of a tapered glasshouse, with a crowned painted roof.
 const bow=(z,h)=>[[-top+.038,h-.027,z],[0,h,z],[top-.038,h-.027,z]]
 const rows=[bow(frontRoof-.077,roof-.035),bow(frontRoof+.251,roof),bow(tail-.187,roof+.005),bow(tail+.078,roof-.034)]
 const screen=(z)=>[[-ox,waist-.023,z],[0,waist+.041,z],[ox,waist-.023,z]]
 const forms=[screen(frontGlass),...rows,screen(rearGlass)]
 for(let k=1;k<forms.length;k++)for(let j=0;j<2;j++){
   let p=forms[k-1],q=forms[k]
   quad(p[j],q[j],q[j+1],p[j+1],k===1||k===5?glass:paint)
 }
 for(let s of [-1,1]){
   const A=[s*ox,waist-.015,frontGlass],B=[s*ox,waist-.015,rearGlass]
   const C=[s*top,roof-.075,tail],D=[s*top,roof-.075,frontRoof]
   const face=[A,B,C,D]
   if(s===1)face.reverse()
   quad(...face,glass)
   rail(A,B,.018,chrome);rail(A,D,.052,paint);rail(B,C,pickup?.062:.082,paint)
   rail(D,C,.067,paint)
   const cap0=rows[0][s===1?2:0],cap1=rows[3][s===1?2:0]
   quad(D,C,cap1,cap0,paint)
   m.tri(A,D,cap0,paint);m.tri(B,C,cap1,paint)
   for(let z of (wagon&&!pickup?[.096,tail-.5]:[.065]))rail([s*ox,waist,z],[s*top,roof-.071,z-.043],.052,trim)
   if(wagon&&!pickup){
      for(let z of [frontRoof+.212,tail-.088])box(s*(top-.092),roof+.017,z,.074,.095,.158,trim)
      rail([s*(top-.092),roof+.058,frontRoof+.184],[s*(top-.092),roof+.058,tail-.035],.033,alloy)
   }
   box(s*(w-.028),.237,0,.077,.109,back-forward-2*radius-.18,tall?trim:paint)
   for(let z of [-.087,...(pickup?[]:[.899])])box(s*w,waist-.128,z,.041,.043,.162,chrome)
   rail([s*(w-.01),.282,.071],[s*w,waist-.064,.074],.007,trim)
   const mz=frontGlass+.323
   rail([s*(ox-.051),waist+.033,mz],[s*(w+.048),waist+.098,mz],.046,trim)
   m.ball(s*(w+.05),waist+.121,mz,.131,.075,.088,paint)
   box(s*(w+.064),waist+.12,mz+.056,.177,.089,.024,glass)
   wheel(s,forward);wheel(s,back)
   // Project lenses out past each of the three bumper bevels. The corner
   // return belongs to the same housing as the end face.
   const lamp=(end,y,h,c,expand)=>{
     const arc=[[w-.526,-.002],[w-.159,-.002],[w-.051,.064],[w+.006,.198],[w+.006,.352]]
     const point=(j,f)=>[s*(arc[j][0]+(j>1?expand:0)),y+h*f+(j>2?.028:0),end*(extent-arc[j][1]+(j<4?expand:0))]
     for(let j=0;j<4;j++){
       let corners=[point(j,-.5),point(j+1,-.5),point(j+1,.5),point(j,.5)]
       if(s!==end)corners.reverse()
       quad(...corners,c)
     }
   }
   const y=waist-(tall?.221:.206)
   lamp(1,y,tall?.25:.188,trim,.012)
   lamp(1,y,tall?.214:.157,'#940e19',.023)
   lamp(1,y+.026,.046,'#df4137',.032)
   lamp(1,y-.049,.033,'#e5bca4',.036)
   lamp(-1,waist-.256,tall?.207:.146,trim,.012)
   lamp(-1,waist-.256,tall?.153:.094,'#d0d5cc',.021)
   lamp(-1,waist-.294,.032,'#fbe9be',.03)
   box(s*.727,.322,extent-.026,.187,.063,.108,trim)
   if(!pickup)rail([s*(w-.285),waist+.032,frontGlass],[s*(w-.406),waist-.123,-extent+.139],.012,'#67696b')
 }
 if(pickup){
    box(0,waist+.022,1.666,1.666,.061,1.514,'#373a3e')
    for(let s of [-1,1])box(s*(w-.079),waist+.085,1.681,.131,.189,1.546,paint)
    box(0,waist+.064,2.412,1.822,.116,.097,paint)
 }
 const h=waist-.366
 box(0,h,-extent,.912,tall?.319:.213,.029,trim)
 for(let j=0;j<4;j++)box(0,h+(j-1.5)*.056,-extent-.019,.883,.014,.023,j===3?chrome:'#575859')
 box(0,.297,-extent,.883,.118,.024,trim)
 for(let [side,y] of [[1,waist-.326],[-1,.427]]){
   const z=side*(extent+.034)
   box(0,y,z,.348,.165,.022,'#e4ddc3')
   box(0,y+.046,z+side*.013,.293,.017,.01,'#93232c')
   for(let j=-3;j<=3;j++)box(j*.032,y-.009,z+side*.015,.015,.043,.01,'#63373c')
 }
 box(0,waist-.523,extent+.012,w*1.642,.044,.066,trim)
 box(0,waist-.184,extent+.023,.138,.058,.045,chrome)
 box(0,.238,extent-.024,w*1.694,.088,.089,trim)
 return m
}
