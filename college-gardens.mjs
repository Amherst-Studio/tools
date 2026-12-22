// Estimated canopy positions from 2015 top returns, reconciled against the
// spring 2025 canopy shadows and the newer paths (local x,z in metres).
import {random} from '../src/geo.js'
import {lib,chap,deck,court,a,grade,world} from './college-site.mjs'
const pi=Math.PI,r=random(193715),iron='#303539',wood='#956e47'
export function gardens(m){
 const sites=[]
 function tree(x,z,h,breadth,id,y=grade(x,z)){
   sites.push([x,z,h,breadth,id,r()*360,y])
 }
 const shade=[
 [-1128,58,21.6,1.69],[-1116,106,15.3,1.18],[-1095,111,9.5,.86],
 [-1099,95,9,.7],[-1101,128,11.2,1.1],[-1061,145,20.4,1.68],
 [-1045,151,20.8,1.61],[-1040,106,9.3,.92],[-1029,91,9.4,.78],
 [-1009,124,8.3,.72],[-1016,152,18.2,1.3],[-996,157,17.5,1.42],
 [-1016,42,11.9,1.12],[-1043,24,7.1,.82],[-987,65,16.6,1.32],
 [-978,85,26,1.81],[-971,110,9.4,.78],[-974,135,12.8,1.13],
 [-995,21,10.6,.93],[-966,-39,16,1.47],[-909,-57,12.4,1.09],
 [-893,-30,17.6,1.46],[-965,155,19.7,1.28],[-1044,-22,11.4,1.11],
 [-1090,-50,12.9,1.35],[-1128,-32,13.8,1.35],[-1076,-31,8.2,.91]]
 for(let [x,z,h,b] of shade)tree(x,z,h,b,9+(r()*6|0))
 // Small trees planted in the sunken court and in square openings at
 // the edge of the library plaza.
 for(const s of [-1,1]){
   for(const v of [-35,-23,-11,1,13,25,37]){
     const u=s*26.7,[x,z]=world(lib,u,v)
     m.frame(x,deck,z,a)
     m.box(0,.012,0,2.38,.052,2.38,'#4d422f')
     for(let k=0;k<4;k++){
       m.frame(x,deck,z,a+k*pi/2)
       m.box(0,.062,1.26,2.51,.132,.18,'#bdb8ac')
     }
     tree(x,z,4.25+2.3*r(),.41+.15*r(),9+(r()*6|0),deck)
   }
   for(const t of [-1,1]){
     tree(...world(lib,(court[0]+court[2])/2+10*s,(court[1]+court[3])/2+10*t),8.7+r(),.84,9+(r()*6|0),deck-3.51)
   }
 }
 // Lamps and slatted benches are original furnishings, with spacing
 // inferred from the paths. Avoid point lights and hard emissive glints.
 function lamp(x,z,y=grade(x,z)){
   m.frame(x,y,z)
   m.rod([0,-.19,0],[0,.53,0],.154,.102,iron,8)
   m.rod([0,.45,0],[0,4.25,0],.081,.046,iron,8)
   for(const [y,w,h,W,color] of [[.1,.21,.08,.209,iron],[.49,.119,.09,.113,iron],
     [4.19,.09,.21,.195,iron],[4.4,.159,.44,.247,'#ebe2bf'],[4.84,.289,.18,.05,iron],[5,.052,.12,.019,iron]]){
     m.rod([0,y,0],[0,y+h,0],w,W,color,8)
   }
   for(const s of [-1,1])for(const t of [-1,1])m.rod([s*.117,4.38,t*.117],[s*.196,4.89,t*.196],.019,.019,iron,4)
 }
 function bench(x,z,rot,y=grade(x,z)){
   m.frame(x,y,z,rot)
   for(const s of [-1,1]){
     const X=s*.81
     m.box(X,.14,0,.087,.58,.31,iron)
     m.box(X,.43,0,.11,.09,.586,iron)
     m.rod([X,.45,-.23],[X,.978,-.36],.042,.042,iron)
     m.rod([X,.42,.21],[X,.692,.21],.03,.03,iron)
     m.rod([X,.692,.21],[X,.704,-.29],.032,.032,iron)
   }
   for(let k=0;k<5;k++){
     m.box(0,.51,k*.099-.199,1.96,.051,.085,wood)
     m.box(0,.56+k*.098,-.22-.024*k,1.96,.057,.04,wood)
   }
 }
 for(const s of [-1,1])for(const v of [-40,-17,7,31]){
   lamp(...world(lib,s*30.5,v),deck)
   bench(...world(lib,s*26.7,v+1.2),a+s*pi/2,deck)
 }
 for(const p of [[-1141,74],[-1122,79],[-1090,92],[-1077,153],[-1051,97],[-1043,128],
  [-1026,112],[-1020,50],[-1033,27],[-1041,1],[-1051,-29],[-993,60],[-986,34],[-977,1],[-968,-32],
  [-988,124],[-1030,148],[-914,117],[-911,69],[-907,36],[-899,-5],[-897,-38]])lamp(...p)
 for(const p of [[-1100,104,.95],[-1044,99,-1.11],[-1057,138,2.9],[-1027,104,-1.2],[-990,114,-1.75],
  [-988,53,-1.27],[-992,62,-1.27],[-916,97,1.68],[-915,72,1.68],[-909,30,1.77]])bench(...p)
 // Two curved planted beds flank the south approach. Use the same
 // branching tree meshes as the street kit, downscaled for shrubs.
 for(const s of [-1,1]){
   for(let i=0;i<29;i++){
     const t=i/28,u=s*(5.72+5.7*Math.sin(t*1.67)),v=12.76-3.12*t*t
     const [x,z]=world(chap,u+r()*.32,v+r()*.48)
     tree(x,z,.91+r()*.72,.083+r()*.091,r()*6|0,grade(x,z)-.29)
   }
 }
 for(const [x,z,h] of [[-1051,123,3.7],[-1048,113,4.4],[-1067,130,1.4],[-1080,111,2.8],[-1072,94,2.6]]){
    tree(x,z,h,.36,3)
 }
 return sites
}
