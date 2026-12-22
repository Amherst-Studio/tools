// MassGIS spring 2025, Town metered parking inventory and OSM. East and
// south in metres. Rows are [easting, painted centre, westbound offset,
// eastbound offset]. The through lane runs outside a short left pocket.
// The source graph retains every original junction and turn restriction.
import records from '../src/town-records.json' with {type:'json'}
import {clamp} from '../src/geo.js'
const line=[
 [-398.6,1593.7,1.77,1.77],[-392,1593.72,3.32,1.83],
 [-385.2,1593.6,4.86,1.91],[-382,1593.57,4.93,1.91],
 [-372,1593.34,4.98,1.92],[-363,1593.05,4.98,1.95],
 [-356,1592.84,4.96,1.94],[-351,1592.61,4.83,1.96],
 [-346,1592.19,4.55,1.97],[-341,1591.32,4.05,1.96],
 [-336,1590.14,3.47,1.89],[-330.7,1588.54,2.96,1.83],
 [-325,1586.47,2.44,1.81],[-321,1585.49,2.01,1.74],
 [-314,1584.71,1.82,1.73],[-303,1583.7,1.78,1.74],
 [-296.2,1583.05,1.73,1.71],[-281,1581.78,1.69,1.69],
 [-272.8,1581.19,1.68,1.69],[-257.9,1580.52,1.68,1.69],
 [-242,1579.97,1.69,1.69],[-224.6,1579.29,1.68,1.67],
 [-215.5,1578.87,1.64,1.67],[-189,1577.31,1.63,1.63],
 [-162.4,1575.63,1.65,1.65],[-153.8,1575.1,1.77,1.77]
]
// Cubic Hermite with shared tangents. Do not pass through the corner
// of the simplified network polyline at the top of the hill.
export function sample(x,k=1,rows=line,linear=false){
 let j=1
 while(j<rows.length-1&&x>rows[j][0])j++
 const a=rows[j-1],b=rows[j],t=clamp((x-a[0])/(b[0]-a[0]))
 if(linear)return a[k]+t*(b[k]-a[k])
 const slope=i=>{
   const l=rows[Math.max(i-1,0)],r=rows[Math.min(rows.length-1,i+1)]
   return (r[k]-l[k])/(r[0]-l[0])
 }
 return a[k]+(b[k]-a[k])*t*t*(3-2*t)+(b[0]-a[0])*t*(1-t)*((1-t)*slope(j-1)-t*slope(j))
}
export const center=x=>sample(x),angle=x=>Math.atan2(center(x+.5)-center(x-.5),1)
export const route=Array.from({length:247},(_,i)=>{
 const x=-399+i,z=center(x)
 return [x,z-sample(x,2),z+sample(x,3),z-1.61]
})
// North and south faces need independent cuts for Boltwood Walk,
// service access, the crossing refuge and the mouth of Churchill.
export const north=[
 [-327.6,1579.23],[-321.87,1578.3],[-314.71,1577.19],[-307.29,1576.04],[-298,1575.16],[-290,1574.58],[-285.88,1574.32],
 [-283.45,1574.07],[-280.35,1573.33],[-278.65,1572.48],[-277.4,1571.08],
 [-276.86,1569.85],[-270.05,1568.4],[-268.15,1570.97],[-266.53,1572.35],
 [-264.65,1573.31],[-262,1573.94],[-259.64,1574.11],[-256,1574.04],
 [-251,1573.77],[-236,1573.37],[-224,1572.8],[-211,1572.46],
 [-193,1571.45],[-179,1570.67],[-167.08,1570.03],[-165.58,1570.39],
 [-164.52,1570.99],[-162.45,1571.17],[-161.03,1570.85],[-159.81,1570.16],[-158.86,1569.11]
]
export const south=[
 [-319.35,1592.12],[-314,1591.68],[-309.6,1591.19],[-304.13,1590.58],[-300.84,1590.09],
 [-298.8,1589.01],[-292.79,1588.74],[-284,1588.63],[-276,1588.14],[-266,1587.34],
 [-262.67,1587.14],[-261.23,1586.35],[-259.73,1585.19],[-257.3,1584.83],[-255.63,1585.02],
 [-253.78,1586.3],[-252.65,1586.45],[-245.2,1586.13],[-243.61,1585.11],
 [-242.86,1584.11],[-238.65,1583.87],[-237.06,1585.52],[-234.74,1585.76],
 [-223.8,1585.14],[-218,1584.88],[-211.9,1584.63],[-206.14,1584.13],
 [-184,1583.18],[-170.58,1582.47],[-167.3,1582.21],[-165.64,1581.48],
 [-164.34,1580.37],[-162.66,1580.07],[-161.2,1580.21],[-159.75,1580.99],[-158.34,1582.51]
]
export const edge=(x,s)=>sample(x,1,s<0?north:south,true)
export const runs=[
 [-1,[880,902,943,957,1008]],[1,[882,905]],[1,[1010,1030,1076,1102,1117]],
 [-1,[1154,1171,1187,1200,1210,1220,1231,1244,1257,1265,1275,1290,1308]],
 [1,[1160]],[1,[1196,1208]],[1,[1250,1261,1268,1283,1295,1312]]
]
// The point identifies the space. Small corrections keep the body
// parallel to the curb and out of ramps, driveways and through lanes.
const correction={880:-317.19,882:-316.88,902:-311.21,905:-310.7,957:-298.12,
 1010:-289.27,1030:-283.58,1117:-265.01,1160:-249.64,1196:-234.22,1208:-228.18,
 1231:-214.53,1250:-204.46,1265:-195.64,1275:-189.26,1308:-173.32}
const fleet={880:46,902:48,957:44,905:47,1010:45,1076:49,1102:44,1117:46,1154:47,
 1187:49,1200:45,1210:46,1231:48,1244:44,1265:47,1275:45,1290:49,1308:48,
 1160:48,1196:44,1208:46,1250:47,1261:45,1283:49,1295:46,1312:44}
export const spaces=runs.flatMap(([side,ids],row)=>ids.map(id=>{
 const [,a,b]=records.parking.find(r=>r[0]===id),x=correction[id]??a
 const v=Math.abs(edge(x,side)-center(x)),width=Math.min(2.48,Math.max(2.13,v-3.37))
 const z=edge(x,side)-side*(width/2+.039)
 const yaw=Math.atan2(edge(x+1.6,side)-edge(x-1.6,side),3.2)
 return {id,a,b,x,z,row,width,side,yaw,model:fleet[id]}
}))
export const localTile=key=>['-3,10','-2,10','-3,11','-2,11'].includes(key)
export function mainSurface(key,pixels){
 if(!localTile(key))return
 const [u,v]=key.split(',').map(n=>Number(n)*144)
 for(let i=0;i<288;i++){
  const x=u+(i+.5)/2
  if(x< -382.2||x> -159)continue
  const zim=center(x),l=x< -327.6?zim-5.4:edge(x,-1)-.17,h=x< -319.35?zim+4.12:edge(x,1)+.17
  const west=zim-sample(x,2),east=zim+sample(x,3)
  for(let j=Math.max(0,Math.floor((l-v)*2));j<288;j++){
     const z=v+(j+.5)*.5
     if(z<l)continue
     if(z>h)break
     const a=(j*288+i)*4
     const tire=axis=>Math.exp(-Math.pow((Math.abs(z-axis)-.78)/.54,2))
     const wear=Math.max(tire(east),tire(west),clamp((-x-338)/18)*tire(zim-1.62))
     const gutter=clamp(1-Math.min(h-z,z-l)/.79)
     pixels.set([89-Math.round(9*wear+5*gutter),86,101],a)
  }
 }
}
