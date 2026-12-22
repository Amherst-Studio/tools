// A map of the actual recorded path, independent of the planner or UI.
// Sample by arc length so stopped frames don't overweight a stoplight.
import fs from 'node:fs'
import {createCanvas} from '@napi-rs/canvas'
import map from './map-native.mjs'
import {terrain} from './terrain.mjs'
import {grade as campusGrade} from './college-site.mjs'
const key=process.argv[2]||'college-trip'
if(!/^[a-z0-9-]+$/.test(key))throw Error('Choose a recorded trip folder')
const dir='output/'+key+'/'
const points=fs.readFileSync(dir+'trip.csv','utf8').trim().split('\n').slice(1).map(row=>row.split(',',2).map(Number))
const [endX,endZ]=points.at(-1)
const books=Math.hypot(endX+361.99,endZ-1593.16)<3
const athletics=Math.hypot(endX+64,endZ-1107.45)<1
const beach=Math.hypot(endX+431.69,endZ+2988.85)<1
const middle=Math.hypot(endX-348.46,endZ-680.144)<.1
const civic=middle||beach||athletics||books||Math.hypot(endX+329.29,endZ-1608.84)<2
const school=Math.hypot(endX-108.59,endZ-272.8)<5
if(Math.hypot(points[0][0]-660.32,points[0][1]+1045.38)>.5||(!civic&&!school&&Math.hypot(endX+1155.5,endZ-82.6)>5))throw Error('Expected a complete trip from Cherry Lane to UMass, North Beach, Wildwood, the middle school, the old track, Amherst Books or Town Hall')
if(school)for(const [e,z] of [[-54.1,-943.9],[-160,187]])if(!points.some(([x,y])=>Math.hypot(e-x,z-y)<8))throw Error('Missed intersection '+e+','+z)
// Mirror Streets.Bank precedence, including the Mill River abutments.
// Read the packed local overrides rather than assuming the regional road
// grade remains the visible surface within the pond grid.
const pack='Unity/Assets/StreamingAssets/Amherst/'
const assets=beach?[fs.readFileSync(pack+'mill.bin'),fs.readFileSync(pack+'inlet.bin')]:null
const ground=beach?(await import('./pond-bank.mjs')).Y:null
function node(x,z){
 if(x>=-486&&x<=-144&&z>=-2892&&z<=-2760){
    const y=assets[0].readFloatLE(4*((x+486)/3+115*((z+2892)/3)))
    if(y)return y
 }
 if(x>=-450&&x<=0&&z>=-3168&&z<=-2889){
    const y=assets[1].readFloatLE(4*((x+450)/3+151*((z+3168)/3)))
    if(y)return y
 }
 return ground(x,z)
}
function grade(x,z){
 if(!beach||x< -489||z< -3171||x>3||z> -2757)return campusGrade(x,z)
 const a=Math.floor(x/3)*3,b=Math.floor(z/3)*3,u=(x-a)/3,v=(z-b)/3
 return u+v<=1?node(a,b)*(1-u-v)+node(a+3,b)*u+node(a,b+3)*v:
    node(a+3,b+3)*(u+v-1)+node(a+3,b)*(1-v)+node(a,b+3)*(1-u)
}
let s=0,next=0,prev=points[0],step=2.73
const track=[]
for(let [x,z]of points){
 const dx=x-prev[0],dz=z-prev[1],d=Math.hypot(dx,dz)
 if(d>6)throw Error('Discontinuity in measured trip')
 while(d&&next<=s+d){
   const t=(next-s)/d,u=prev[0]+t*dx,v=prev[1]+t*dz
   track.push([next,u,v,terrain(u,v)+95,grade(u,v)+95]);next+=step
 }
 prev=[x,z];s+=d
}
function stats(j){
 const change=[]
 for(let k=2;k<track.length;k++)change.push([Math.abs((track[k][j]+track[k-2][j]-2*track[k-1][j])*100/step),k])
 change.sort((a,b)=>a[0]-b[0])
 const q=p=>+change[Math.floor((change.length-1)*p)][0].toFixed(3)
 const [station,x,z]=track[change.at(-1)[1]-1]
 return {p50:q(.5),p95:q(.95),p99:q(.99),max:q(1),at_m:Math.round(station),x:+x.toFixed(2),z:+z.toFixed(2)}
}
// A right-angle turn on a smooth hillside changes the grade along the
// route even when the ground is a plane. Separate this effect from bumps.
function decompose(sample){
 const delta=[]
 for(let i=1;i<track.length-1;i++){
   const [s,x,z]=track[i]
   const a=track[i-1],b=track[i+1]
   const dx=(sample(x+1,z)-sample(x-1,z))*.5,dz=(sample(x,z+1)-sample(x,z-1))*.5
   const turn=(dx*(a[1]+b[1]-2*x)+dz*(a[2]+b[2]-2*z))*100/step
   const raw=(sample(a[1],a[2])+sample(b[1],b[2])-2*sample(x,z))*100/step
   delta.push({s,x,z,error:Math.abs(raw-turn),raw:Math.abs(raw),turn:Math.abs(turn)})
 }
 const sharpest=delta.reduce((a,b)=>a.raw>b.raw?a:b)
 delta.sort((a,b)=>a.error-b.error)
 const stats=[.5,.95,.99,1].map(p=>+delta[Math.floor((delta.length-1)*p)].error.toFixed(3))
 return {p50:stats[0],p95:stats[1],p99:stats[2],max:stats[3],residualAtSharpestTurn:+sharpest.error.toFixed(3),
    highestResidualAt_m:Math.round(delta.at(-1).s)}
}
const fit={step_m:step,length_m:+s.toFixed(1),metric:'Absolute grade change in percentage points between adjacent 2.73 m chords of recorded travel',survey:stats(3),game:stats(4),residualMetric:'Absolute residual after subtracting the directional change on a local plane, estimated with 2 m central differences',
 surveyResidual:decompose(terrain),gameResidual:decompose(grade)}
console.log(fit)
fs.writeFileSync(dir+'grade.json',JSON.stringify(fit,null,2)+'\n')
const W=1700,H=1460,canvas=createCanvas(W,H),g=canvas.getContext('2d')
const pad=78,dx=W-pad*2,m=beach?.409:middle?.354:civic?.301:school?.528:.554,X=x=>pad+(x+(beach?1730:middle?2030:civic?2650:school?1215:1830))*m,Z=z=>159+(z+(beach?3285:middle?1650:civic?1577:school?1545:1516))*m
const ink='#153539',light='#f6f3e9',copper='#b84627'
g.fillStyle=light;g.fillRect(0,0,W,H)
function txt(text,x,y,px,style,color=ink,align='left'){
 g.textAlign=align;g.font=style+' '+px+'px Arial';g.fillStyle=color;g.fillText(text,x,y)
}
function stroke(points,color,w){
 g.beginPath();for(let p of points)g.lineTo(...p)
 g.strokeStyle=color;g.lineWidth=w;g.stroke()
}
function shape(p){
 g.beginPath();for(let i=0;i<p.length;i+=2)g.lineTo(X(p[i]),Z(p[i+1]))
}
function paint(p,c){shape(p);g.closePath();g.fillStyle=c;g.fill()}
function pin(text,x,z,d=0,rot=0,em=false){
 g.save();g.translate(X(x),Z(z));g.rotate(rot)
 const size=em?29:21
 g.font='bold '+size+'px Arial'
 const w=g.measureText(text).width
 g.beginPath();g.roundRect(-w/2-12,d-size/2-7,w+24,size+14,6)
 g.fillStyle=em?ink:'#faf8efd9';g.fill()
 txt(text,0,d+size*.34,size,'bold',em?light:ink,'center')
 g.restore()
}
txt('AMHERST    /    THE LONG WAY HOME',pad,55,20,'bold',copper)
txt(middle?'Cherry Lane to the middle school':beach?'Cherry Lane to North Beach':athletics?'Cherry Lane to the old track':books?'Cherry Lane to Amherst Books':civic?'Cherry Lane to Town Hall':school?'Cherry Lane to Wildwood':'Cherry Lane to Campus Pond',pad,121,57,'bold')
txt((s/1000).toFixed(2)+' km  •  guided drive',W-pad,113,30,'bold',ink,'right')
g.save();g.beginPath();g.rect(pad,159,dx,1033);g.clip()
g.fillStyle='#dfe6d5';g.fillRect(pad,159,dx,1033)
for(const [kind,p] of map.areas)paint(p,({park:'#bdd4ab',farm:'#e1d5af',field:'#b6c991',lake:'#659ba5',sand:'#d7cfb6',lot:'#dadace'})[kind]||'#dfe6d5')
for(const [kind,p]of map.areas)if(kind==='lake')paint(p,'#659ba5')
for(const [x,z,w,l,a,,,p]of map.buildings){
 if(beach?(x< -1800||x>2100||z< -3320||z> -700):civic?(x< -2740||x>2550||z< -1650||z>1940):(x< -2000||x>(school?1920:1080)||z< -1700||z>500))continue
 if(p.length)paint(p,'#acb5a9')
 else{
    g.save();g.translate(X(x),Z(z));g.rotate(a);g.fillStyle='#a4afa5';g.fillRect(-w*m/2,-l*m/2,w*m,l*m);g.restore()
 }
}
g.lineJoin='round';g.lineCap='round'
for(let layer=0;layer<2;layer++)for(const [,type,p] of map.roads){
 if(type<0&&layer)continue
 shape(p);g.lineWidth=type<0?1.47:(2.12+type*1.41+(layer?0:1.35))
 g.strokeStyle=type<0?'#f0ede0':layer?'#fbfaf3':'#a3b1a3';g.stroke()
}
const line=track.map(([,x,z])=>[X(x),Z(z)])
stroke(line,'#fff9ed',15);stroke(line,copper,8)
for(let [x,y] of [line[0],line.at(-1)]){
 g.beginPath();g.arc(x,y,13,0,Math.PI*2);g.fillStyle=ink;g.fill();g.strokeStyle=light;g.lineWidth=5;g.stroke()
}
pin('Cherry Lane',667,-1045,49,0,true)
if(beach){
 pin('North Beach',-752,-3034,0,0,true)
 pin('Puffer’s Pond',-205,-3025,0)
 pin('Mill Street',-517,-2774,0,.45)
 pin('State Street',58,-2818,0,-.19)
 pin('Sheerman Lane',129,-1451,-8,.21)
 pin('Eastman Lane',-572,-886,0,-.18)
}else if(middle){
 pin('The middle school',910,680,0,0,true)
 pin('High school',498,1108,0)
 pin('Chestnut St',68,884,0,.12)
 pin('Eames Pl',182,502,0)
 pin('Wildwood',339,275,0)
 pin('Sheerman Ln',106,-1411,-2,.23)
 pin('Eastman Lane',-523,-904,0,-.21)
 pin('UMass Amherst',-968,-243,0,0,true)
 pin('East Pleasant St',-195,-409,0,-1.37)
 pin('Strong St',204,136,0,.16)
}else if(civic){
 pin('Eastman Lane',-556,-870,-8,-.22)
 pin('UMass Amherst',-1250,-316,0,0,true)
 pin('East Pleasant St',-14,-391,0,-1.37)
 pin('Wildwood',416,284,0)
 pin('Middle school',670,631,0)
 pin('High school',443,1029,0)
 pin('North Pleasant St',-893,1078,-15,-.77)
 if(athletics){
   pin('Old running track',-44,1275,0,0,true)
   pin('Town Common',-435,1760,0)
 }else pin(books?'Amherst Books':'Town Hall',130,1610,0,0,true)
 pin('Amity Street',-990,1560,19)
}else{
pin('Emily Ln',411,-1090,-4,.4)
pin('Sheerman Ln',153,-1418,-6,.27)
pin('East Pleasant St',-45,-1148,-28,-1.45)
pin('Eastman Ln',-519,-785,-33,-.26)
if(school){
pin('Eastman Lane signal',-335,-928,10)
pin('North Fire Station',209,-980,-23)
pin('UMass police',168,-864,12)
pin('East Pleasant St',-116,-368,-35,-1.39)
pin('Strong St',-30,191,-40,.13)
pin('Wildwood Elementary',464,296,0,0,true)
pin('Campus Pond',-786,42,0)
}else{
pin('Governors Dr',-1297,-648,-28,.15)
pin('Commonwealth Ave',-1543,-170,39,1.26)
pin('Hicks Way',-1367,137,-28,-.32)
pin('UMass Amherst',-1219,-25,0,0,true)
pin('Old Chapel',-1097,191,0)
pin('Campus Pond',-786,42,0)
pin('Wildwood',162,207,0)
}
}
g.restore()
const scale=200*m
stroke([[W-pad-211,1109],[W-pad-53,1109]],light,48)
stroke([[W-pad-188,1104],[W-pad-188,1116],[W-pad-188+scale,1116],[W-pad-188+scale,1104]],ink,3)
txt('200 m',W-pad-134,1108,18,'bold',ink,'center')
txt('GROUND ELEVATION',pad,1239,19,'bold')
const low=Math.floor(Math.min(...track.map(p=>p[4]))/5)*5,hi=Math.ceil(Math.max(...track.map(p=>p[4]))/5)*5
const ex=d=>pad+80+d/s*(dx-104),ey=h=>1385-119*(h-low)/(hi-low)
for(let y of [low,hi]){
 txt(y+' m',pad+62,ey(y)+6,18,'normal',ink,'right')
 stroke([[ex(0),ey(y)],[ex(s),ey(y)]],'#c7cbbc',2)
}
for(let j of [3,4])stroke(track.map(row=>[ex(row[0]),ey(row[j])]),j===3?'#a6b9b3':copper,j===3?8:3.7)
for(let [i,name]of ['USGS terrain','In game'].entries()){
 let x=W-pad-372+202*i
 stroke([[x,1232],[x+41,1232]],i?copper:'#a6b9b3',6)
 txt(name,x+54,1239,19,'bold')
}
txt('© OpenStreetMap contributors    /    USGS 3DEP',pad,1433,18,'normal')
txt(middle?'North is up. Follow Eames Place onto Chestnut, then turn left toward the blue canopy.':beach?'North is up. The drive ends at the trailhead by the parking area off Mill Street.':athletics?'North is up. The drive ends beside the old track on Regional High School Drive.':books?'North is up. Look for the striped awning on Main Street.':civic?'North is up. The drive ends on Boltwood Avenue.':school?'North is up. The route follows the car to the school drive.':'North is up. The drive ends west of the plaza. Continue on foot.',W-pad,1433,19,'normal',ink,'right')
fs.writeFileSync(dir+(civic?'profile.png':'route.png'),canvas.toBuffer('image/png'))
