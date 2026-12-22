// Original street elevations from public building footprints and published
// exterior references. Coordinates in each frame run south and west, in m.
// Materials use the markers in Neighborhood.ToMesh. No photograph is embedded.
import * as T from 'three'
import {height} from './graded-height.mjs'
import {random} from '../src/geo.js'
const glass='#ffff00',red='#ff00ff',dark='#333739',steel='#abadac',cream='#eee9d9',limestone='#b8ac98'
const pi=Math.PI
function site(m,b,originX,originZ,bearing,base){
 const c=Math.cos(bearing),s=Math.sin(bearing)
 const free=(u,v)=>height(originX+u*c-v*s,originZ+u*s+v*c)-base
 const frame=(u=0,v=0,angle=0)=>m.frame(originX+u*c-v*s,base,originZ+u*s+v*c,bearing+angle)
 frame()
 const quad=(...p)=>m.quad(...p),box=(...p)=>m.box(...p),pipe=(a,b,r,col,n=8)=>m.rod(a,b,r,r,col,n)
 const face=(a,b,low,high,v,col)=>quad([a,low,v],[b,low,v],[b,high,v],[a,high,v],col)
 const p=b[7],path=[]
 for(let i=0;i<p.length;i+=2){
   const dx=p[i]-originX,dz=p[i+1]-originZ
   path.push(new T.Vector2(c*dx+s*dz,-s*dx+c*dz))
 }
 function shell(h,col,textured=false){
   for(const face of T.ShapeUtils.triangulateShape(path,[])){
     m.tri(...face.reverse().map(i=>[path[i].x,h,path[i].y]),'#646262')
   }
   for(let j=0;j<path.length;j++){
     const a=path[j],b=path[(j+1)%path.length]
     const start=m.col.length
     quad([a.x,-2.1,a.y],[b.x,-2.1,b.y],[b.x,h,b.y],[a.x,h,a.y],col)
     if(textured){
       const u=a.distanceTo(b)/3.9
       for(const [j,[s,t]]of [[0,-.55],[u,-.55],[u,h/3.9],[u,h/3.9],[0,h/3.9],[0,-.55]].entries()){
          m.col[start+j*3]=-13;m.col[start+j*3+1]=s;m.col[start+j*3+2]=t
       }
     }
   }
 }
 // Drape concrete panels over the same terrain used for wheel contact.
 function slab(a,b,d,e,color,lift=.038){
   const nx=Math.max(1,Math.ceil(Math.abs(b-a)/1.45)),nz=Math.max(1,Math.ceil(Math.abs(e-d)/1.45))
   const pt=(i,j)=>{
     const x=a+(b-a)*i/nx,z=d+(e-d)*j/nz
     return [x,free(x,z)+lift,z]
   }
   for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)quad(pt(i,j),pt(i,j+1),pt(i+1,j+1),pt(i+1,j),color)
 }
 function curtain(x,y,z,w,h,n,levels,col=steel){
   face(x-w/2,x+w/2,y,y+h,z,glass)
   for(let i=0;i<=n;i++)box(x+w*(i/n-.5),y+h/2,z+.05,i&&i<n?.051:.11,h+.05,.12,col)
   for(let j=0;j<=levels;j++)box(x,y+h*j/levels,z+.065,w+.1,.055,.125,col)
 }
 function globe(x,z,h=3.35){
   const y=free(x,z)
   pipe([x,y-.2,z],[x,y+h,z],.061,dark,9)
   pipe([x,y-.05,z],[x,y+.39,z],.125,dark)
   m.rod([x,y+h-.15,z],[x,y+h+.09,z],.095,.183,dark,10)
   m.ball(x,y+h+.28,z,.224,.286,.224,cream,true)
   m.rod([x,y+h+.47,z],[x,y+h+.6,z],.258,.052,dark,12)
   m.rod([x,y+h+.6,z],[x,y+h+.72,z],.052,.012,dark,8)
 }
 const rng=random(7607)
 function hedge(x,z,n=12){
   for(let i=0;i<n;i++){
     const u=x+rng()*2.4-1.2,v=z+rng()*1.38-.69
     m.ball(u,free(u,v)+.32,v,.44+rng()*.21,.36+rng()*.38,.444,['#525d31','#383e27','#817635','#645d33'][i%4],false,rng)
   }
 }
 return {frame,free,quad,box,pipe,face,shell,slab,curtain,globe,hedge}
}
export function northFire(m,b){
 // OSM 217056235. Three full-height bays and a smaller bay, recessed
 // office window and raised sloping clerestory above the north volume.
 const {box,frame,free,quad,pipe,face,shell,slab,globe,hedge,curtain}=site(m,b,-29.2,-994,Math.atan2(14.5,.9),11.64)
 const block='#ada18b',coping='#494848',under='#534e45',doors='#c9c8be'
 shell(4.285,block,true)
 box(5.92,4.69,-5.42,28.37,.802,4.92,block)
 box(7.45,4.829,-.97,24.53,.473,4.62,cream)
 box(7.45,5.098,-.97,24.6,.086,4.7,coping)
 box(7.45,4.586,.748,24.57,.072,1.18,under)
 for(let i=0;i<28;i++)box(-4.58+i*.876,4.829,1.354,.014,.453,.023,'#c3bdae')
 for(let i=0;i<3;i++){
   const x=2.45+i*4.82
   face(x-2.338,x+2.338,-.28,4.58,.028,under)
   box(x,.337,.053,4.281,.77,.086,doors)
   for(let j=0;j<4;j++)for(let k=0;k<4;k++){
      const u=x-1.569+j*1.046,y=.79+k*.862
      face(u-.495,u+.495,y,y+.763,.116,k===0?'#2f353a':glass)
   }
   for(let k=0;k<=4;k++)box(x,.72+k*.869,.162,4.241,.092,.091,'#767875')
   for(let k=0;k<=4;k++)box(x-2.09+k*1.045,2.57,.151,.064,3.71,.087,'#868983')
 }
 for(let i=0;i<=3;i++){
   let x=.046+i*4.82
   box(x,2.12,.21,.43,5.05,1.05,block)
   box(x,4.74,.69,.268,.269,2.065,block)
   box(x,4.92,1.58,.23,.86,.27,'#908472')
 }
 // Smaller southern entrance below a deeper projecting roof.
 box(17,4.744,2.34,5.04,.748,5.21,cream)
 box(17,5.16,2.33,5.1,.121,5.279,coping)
 box(17,3.956,4.37,5.04,1.33,1.142,cream)
 face(14.93,18.99,-.42,3.33,4.964,'#454547')
 for(let i=0;i<9;i++)box(16.96,-.146+i*.397,5.006,3.63,.373,.122,doors)
 for(let i=0;i<3;i++)box(15.87+i*1.09,2.24,5.101,.91,.341,.064,glass)
 // Pale precast ribs break up the apron fascia and the small bay surround.
 for(let j=0;j<14;j++)box(14.615+j*.367,4.779,4.949,.023,.644,.022,'#bfb7a9')
 box(17,3.268,4.978,4.036,.073,.165,under)
 for(let i=0;i<2;i++)box(17+(i===0?-1:1)*1.94,1.318,5.054,.11,3.87,.223,limestone)
 // Rounded blockwork stair tower with narrow vertical mortar joints.
 const round=(u,v,r,h,tone)=>{
    m.rod([u,-1.14,v],[u,h,v],r,r,tone,32)
    m.rod([u,h,v],[u,h+.144,v],r+.052,r+.052,coping,32)
    m.rod([u,h+.139,v],[u,h+.148,v],r,0,coping,32)
    for(let j=0;j<48;j++){
      const a=2*pi*j/48,x=u+(r+.004)*Math.cos(a),z=v+(r+.004)*Math.sin(a)
      pipe([x,-.03,z],[x,h,z],.012,'#887d6b',4)
    }
 }
 // Lidar separates the low office from the 5.1 m parapet. Only the
 // central sloping clerestory is high enough for a second storey.
 round(-3.05,1.322,1.921,5.04,block)
 for(let y=.16;y<5.04;y+=.392){
    m.rod([-3.05,y,1.322],[-3.05,y+.019,1.322],1.926,1.926,'#867963',32)
    box(-4.16,y,-4.687,9.36,.017,.021,'#928575')
    box(-8.933,y,-7.697,.019,.017,5.92,'#928575')
 }
 box(-3.45,1.87,-7.68,10.94,6.29,5.97,block)
 box(-3.45,5.06,-7.68,11.04,.1,6.04,coping)
 // The lidar profile rises from the low east roof toward the apparatus
 // doors. The raised strip runs along the bays, perpendicular to the old one.
 const lo=-12.1,hi=-5.44
 const A=[2.05,8.43,hi],B=[19.78,8.43,hi],C=[19.78,4.296,lo],D=[2.05,4.296,lo]
 quad(A,B,C,D,'#8c8a7e')
 for(const [a,b]of [[A,D],[B,C]])m.tri([a[0],4.28,hi],a,b,block)
 curtain(10.915,5.089,hi,17.73,3.272,15,2,coping)
 for(let k=1;k<24;k++){
    const u=2.05+k*17.73/24
    pipe([u,8.46,hi],[u,4.33,lo],.029,steel,5)
 }
 for(const [a,b] of [[A,B],[B,C],[C,D],[D,A]])pipe(a,b,.101,coping)
 // Exposed southern return seen from the Eastman light. The footprint
 // fixes the changes in wall depth. Panel joints and glazing are estimates.
 frame(21.08,-7.11,-1.5652)
 for(let j=0;j<=13;j++)box(j*30.25/13,1.624,.057,.026,5.21,.074,'#827c6d')
 for(let j=0;j<14;j++)box(15.12,-.73+j*.369,.045,30.23,.019,.034,'#8c8273')
 box(15.12,4.297,.058,30.41,.158,.369,coping)
 box(15.12,4.386,.063,30.42,.058,.393,steel)
 box(15.12,-.68,.099,30.27,.61,.244,'#786f61')
 for(const x of [2.46,7.14,25.57,29.89]){
    pipe([x,-1.18,.19],[x,4.14,.19],.069,coping)
    for(const y of [.04,2.51])box(x,y,.19,.17,.063,.178,steel)
 }
 for(const x of [4.6,12.75,20.8,27.88]){
    box(x,3.27,.128,.49,.26,.204,dark)
    box(x,3.17,.17,.4,.077,.28,cream)
 }
 for(const x of [10.47,15.12,19.77,24.42]){
    box(x,1.69,.138,1.497,1.61,.12,under)
    curtain(x,1.011,.213,1.289,1.37,2,2,coping)
    box(x,.931,.203,1.732,.107,.34,limestone)
 }
 frame()
 // Coping follows the back of the measured plan, including the projecting
 // wedge near the corner. Avoid a single solid silhouette at the intersection.
 const south=[[21.08,-7.11],[24.74,-6.28],[24.01,-4.32],[21.17,-3.7],[21.01,-1.1]]
 for(let j=1;j<south.length;j++){
   const [a,b]=south[j-1],[c,d]=south[j]
   pipe([a,4.3,b],[c,4.3,d],.112,coping,6)
 }
 // Glass office projects beyond the bay line.
 box(-.022,1.598,1.62,3.132,4.65,2.155,block)
 face(-1.276,1.356,1.33,2.53,2.713,glass)
 for(let x of [-.65,.024,.705])box(x,1.93,2.739,.045,1.25,.08,under)
 for(let side of [-1,1])for(let j=0;j<12;j++){
    let t=pi*(j/12-.5),u=pi*((j+1)/12-.5),pt=v=>[(side<0?-1.26:1.35)+side*.426*Math.cos(v),1.93+.6*Math.sin(v),2.732]
    m.tri([(side<0?-1.26:1.35),1.93,2.732],pt(t),pt(u),glass)
 }
 for(let z of [-6.22,-9.8]){
    frame(-8.96,z,pi*.5)
    for(let y of [1.44]){
       box(0,y,.025,.772,2.326,.15,under)
       face(-.293,.293,y-1.08,y+1.08,.113,glass)
       box(0,y-1.167,.111,.861,.123,.226,limestone)
    }
 }
 frame()
 for(let j=0;j<7;j++){
   let x=-.61+3.181*j
   slab(x,x+3.162,.16,25.45-.036*x,j%2?'#aaa598':'#a49e92')
 }
 for(let x of [-5.67,21.8]){
   const y=free(x,7)
   pipe([x,y-.1,7],[x,y+3.19,7],.068,coping)
   pipe([x-.54,y+3.16,7],[x+.54,y+3.16,7],.052,coping)
   for(let t of [-.49,0,.49])m.ball(x+t,y+3.366,7,.233,.233,.233,cream,true)
 }
 hedge(-5.6,4.12);hedge(22.85,7.7)
}
export function umass(m,b){
 // OSM 217056240. A low south wing, main brick volume and two
 // glazed bays under projecting metal fascia. The 2015 laser survey
 // distinguishes two high lanterns from the lower wing and flat roof.
 const {box,frame,free,quad,pipe,face,shell,slab,globe,hedge,curtain}=site(m,b,-10.4,-894,Math.atan2(15.7,1.5),12.049)
 const frameColor='#a9a8a2',chalk='#d2cbb5',eave='#9c9e9a'
 shell(3.43,red)
 function volume(a,b,back,front,top){
   const x=(a+b)/2,z=(back+front)/2,w=b-a,d=front-back
   box(x,top*.5-.72,z,w,top+1.42,d,red)
   box(x,.074,z,w+.094,2.289,d+.096,limestone)
   box(x,1.17,z,w+.179,.146,d+.17,chalk)
   box(x,top-.63,z,w+.067,.114,d+.08,chalk)
   box(x,top+.046,z,w+.61,.222,d+.66,'#676961')
   box(x,top+.208,z,w+1.21,.172,d+1.24,eave)
   box(x,top+.342,z,w+1.32,.107,d+1.37,'#c4c5b9')
   if(top>6)box(x,5.618,z,w+.059,.089,d+.057,'#d2bc9a')
 }
 volume(-9.39,22.53,-21.92,.004,7.64)
 volume(6.82,22.57,-2.35,1.45,7.64)
 volume(22.56,34.89,-19.91,-.347,3.53)
 volume(34.88,43.36,-8.45,-.34,3.53)
 function pane(x,y,z,w=1.984){
    box(x,y,z+.053,w+.178,1.779,.145,'#756859')
    curtain(x,y-.784,z+.136,w,1.505,2,1,frameColor)
    box(x,y-.43,z+.211,w,.085,.097,steel)
    box(x,y-.883,z+.166,w+.3,.174,.316,chalk)
 }
 for(let [z,u,v] of [[0,-8.15,-1.35],[1.45,8.6,20.78]]){
    for(let x of [u,(u+v)/2,v])for(let y of [2.32,6.05])pane(x,y,z)
 }
 for(let x of [24.93,28.71,32.46,37.7,40.86])pane(x,2.186,-.34,1.42)
 frame(-9.4,-.05,pi/2)
 for(let u of [-19.07,-14.37,-4.64])for(let y of [2.29,6.396])pane(u,y,.018)
 box(-7.7,1.014,.079,1.246,2.6,.16,cream)
 frame()
 for(let x of [-7.32,-3.38,1.15,5.08,10.07,14.12,18.98]){
   frame(x,-21.944,pi)
   for(let y of [2.29,6.396])pane(0,y,.033)
 }
 frame()
 const curtainTower=(x,z,w,d,y,h,n,levels)=>{
   box(x,y+h*.5,z-d*.5,w,h,d,'#45484b')
   curtain(x,y,z+.067,w,h,n,levels)
   for(let sign of [-1,1]){
      frame(x+sign*w/2,z-d/2,-sign*pi*.5)
      curtain(0,y,.064,d,h,Math.ceil(d/1.3),levels)
   }
   frame()
   box(x,y+h+.361,z-d*.5,w+.24,.762,d+.24,'#a09f98')
   for(let i=0;i<=n;i++)box(x+w*(i/n-.5),y+h+.364,z+.132,.026,.72,.035,'#737571')
   box(x,y+h+.806,z-d*.5,w+1.57,.166,d+1.53,'#8b8e85')
   box(x,y+h+.95,z-d*.5,w+1.708,.148,d+1.686,'#c9c9bf')
 }
 curtainTower(4.031,2.988,5.69,7.28,.16,9.205,5,10)
 curtainTower(-9.151,-8.825,8.71,4.82,3.262,6.09,6,7)
 box(-10.222,1.019,-11.235,6.6,4.436,4.867,red)
 box(-10.222,.045,-11.235,6.681,2.31,4.982,limestone)
 // Entry doors and canopy.
 box(.026,1.41,1.389,2.37,3.289,2.738,'#383c3d')
 curtain(.026,.132,2.81,2.269,2.88,2,3,frameColor)
 for(let a of [-.108,.108])pipe([a,.938,2.985],[a,1.484,2.985],.027,cream)
 box(-3.55,3.153,2.843,9.925,.193,3.328,eave)
 box(-3.55,3.284,2.843,9.941,.072,3.35,chalk)
 for(let x of [-8.28,-5.195,-2.11,1.08])pipe([x,-.21,4.41],[x,3.155,4.41],.054,steel)
 for(let x=-8.25;x<1;x+=.248)box(x,3.028,2.864,.035,.124,3.246,steel)
 for(let x=-6.42;x< -2.42;x+=1.017){
   let v=6.34
   for(let d of [-.298,.298])pipe([x+d,free(x,v),v],[x+d,.714,v],.032,dark)
   for(let j=0;j<9;j++){
     let tip=k=>[x+.298*Math.cos(k*pi/9),.714+.298*Math.sin(k*pi/9),v]
     pipe(tip(j),tip(j+1),.031,dark)
   }
 }
 // Freestanding flags with modeled folds. Simple colors replace agency emblems.
 for(let [j,x] of [-14.45,-11.17,-7.89].entries()){
   const z=15.88,y=free(x,z),h=j===1?11.93:10.72
   pipe([x,y-.12,z],[x,y+h,z],.071,dark,10)
   m.ball(x,y+h+.078,z,.121,.121,.121,'#c4a56a',true)
   const pt=(i,k)=>{
     const t=i/16,d=k/13
     return [x+2.91*t,y+h-.16-d*1.631-t*.42+.093*t*Math.sin(t*10+d),z+.226*Math.sin(t*10+.568*d)*t+.38*t]
   }
   for(let i=0;i<16;i++)for(let k=0;k<13;k++){
     const color=j!==1?(j===0?'#8bacc7':'#ecece4'):i<7&&k<7?'#283760':k%2?'#fbf7ec':'#b52439'
     quad(pt(i,k),pt(i+1,k),pt(i+1,k+1),pt(i,k+1),color)
     if(j===1&&k<7&&i<7&&(i+k)%2===0)m.ball(...pt(i+.46,k+.5),.023,.023,.026,cream)
   }
 }
 // The approach meets the existing mapped walk on the west side.
 for(let i=-6;i<15;i++)slab(i*1.589,i*1.589+1.561,3.142,5.975,'#beb5a5',.044)
 for(let i=0;i<10;i++)slab(-3.49,.921,5.978+i*1.682,7.628+i*1.682,'#c1b8a8',.045)
 slab(-3.49,1.174,2.484,3.153,'#b7b4a7',.04)
 for(let side of [-1,1]){
   const x=-1.284+side*3.773,z=11.69
   box(x,free(x,z)+.103,z,2.862,.752,.626,red)
   box(x,free(x,z)+.536,z,3.008,.134,.723,chalk)
   globe(x,13.6)
 }
 for(let x of [-17.81,4.32,9.34,19.71])hedge(x,15.307,8)
 for(let x of [6.498,13.119,25.16])globe(x,6.44)
 // A light open lattice silhouettes the mast against the sky.
 for(let i=0;i<3;i++){
   const leg=(i,h)=>[11.74+.64*Math.sin(2*pi*i/3),h,-18.36+.64*Math.cos(2*pi*i/3)]
   pipe(leg(i,7.83),leg(i,18.373),.049,'#767979')
   for(let j=0;j<9;j++)pipe(leg(i,9+j),leg(i+1,10+j),.023,'#77797a',5)
 }
 pipe([11.74,17,-18.36],[11.74,20.51,-18.36],.036,steel)
}
