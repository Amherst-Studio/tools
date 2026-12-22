// North Common and Boltwood Plaza, Amherst MA. OSM path centerlines,
// 2025 MassGIS orthophoto and Town of Amherst North Common Project.
// Fixed plan coordinates. Furniture, curb heights and curve controls are
// reconstructions. New grading is not measured by the 2015 point cloud.
import {inside} from '../src/geo.js'
import map from '../src/map.json' with {type:'json'}
import {plane,raised} from './site-tools.mjs'
import {height} from './graded-height.mjs'
import {stone} from './curbstone.mjs'
import {bikeShare} from './bike-share.mjs'
const lawn=[-388.8,1606,-355,1605.9,-346,1603,-333.9,1603.7,-333,1622,-332.91,1642,-331.3,1675.5,-334.9,1677.3,-388.8,1676.4]
const front=[-321.1,1613.1,-314.8,1612.1,-314,1633.1,-321.37,1633.8]
const bus=[-386.2,1598.8,-350.8,1597.8,-337.6,1595.9,-333.5,1601.5,-333.7,1605,-354,1608.2,-386.4,1608.3]
export const commonCell='-3,11'
const plaza=(x,z)=>((x+332.73)/8.46)**2+((z-1615.77)/8.09)**2
export function commonAt(x,z){
 if(z<1595||z>1678||x< -389||x> -314)return
 if(inside(x,z,bus)||x< -332.5&&plaza(x,z)<1.09)return 'asphalt'
 if(inside(x,z,lawn)||inside(x,z,front))return 'lawn'
}
export function commonSurface(key,pixels){
 if(key!==commonCell)return
 for(let n=0;n<288*288;n++){
   const x=-432+(n%288+.5)/2,z=1584+(Math.floor(n/288)+.5)/2
   const kind=commonAt(x,z)
   if(kind)pixels.set(kind==='lawn'?[111,139,67]:[89,86,101],4*n)
 }
}
export function commonEdge(name,x,z,sign){
 return name==='Boltwood Avenue'&&z<1686.1&&z>1594||
    name==='Main Street'&&x> -388.5&&x< -318&&sign===1||
    name==='South Pleasant Street'&&z>=1604.8&&z<=1677.2&&sign===1
}
// A subset of occupied stalls visible in the 2025 orthophoto. Cars and
// colours are fictional. The centre lane and side entry stay clear.
export const commonParking=[[-1,1626.97,49],[-1,1633.39,46],[1,1633.33,44],
   [-1,1653.03,45],[-1,1659.43,48],[1,1671.45,47]].map(([side,z,id])=>({
      x:-328.3+Math.max(0,z-1639.6)*2.2/42.5+side*3.199,z,id,yaw:Math.PI-(z>1640?.0517:0)
   }))
const grey='#a49d92',iron='#2d3b3b',bronze='#535144',wood='#825839'
const sin=Math.sin,cos=Math.cos,pi=Math.PI
function path(id){
 const [,type,p]=map.roads[id]
 if(type!==-2||p[0]<-398||p[0]>-315||p[1]<1590||p[1]>1685)throw Error('North Common path changed '+id)
 return Array.from({length:p.length/2},(_,i)=>p.slice(2*i,2*i+2))
}
function bezier(a,b,c,d,n=18){
 return Array.from({length:n+1},(_,i)=>{
   const t=i/n,s=1-t
   return a.map((q,j)=>s*s*s*q+3*s*s*t*b[j]+3*t*t*s*c[j]+t*t*t*d[j])
 })
}
// Round corners between OSM vertices within the existing walk width.
// Endpoints and the branches on the west side intentionally stay fixed.
function soften(ps){
 const out=[ps[0]]
 for(let j=1;j<ps.length-1;j++){
    const b=ps[j],toward=a=>b.map((u,i)=>u+(a[i]-u)*.329)
    out.push(...bezier(toward(ps[j-1]),b,b,toward(ps[j+1]),6))
 }
 out.push(ps.at(-1));return out
}
export function buildCommon({mesh:m,instances}){
 m.frame()
 function floor(poly,mat){
   plane(poly,points=>{
     for(let j=2;j<points.length;j++){
       const [a,b,c]=[points[0],points[j-1],points[j]]
       const det=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
       if(Math.abs(det)<1e-7)continue
       for(const [x,z,h]of det<0?[a,b,c]:[a,c,b]){
         const w=mat===-17?5.1:mat===-18?2.49:3.62
         m.pos.push(x,height(x,z)+h,z)
         m.col.push(mat,(x+365)/w,(z-1637)/w)
       }
     }
   })
 }
 function strip(points,w,h,mat=-6,edge=true){
   let last
   for(let j=0;j<points.length;j++){
      const [x,z,lift=h,width=w]=points[j]
      const a=points[Math.max(0,j-1)],b=points[Math.min(points.length-1,j+1)]
      const k=width*.5/Math.hypot(a[0]-b[0],a[1]-b[1])
      const next=[-k,k].map(f=>[x+(b[1]-a[1])*f,z+(a[0]-b[0])*f,lift])
      if(last){
         floor([last[0],next[0],next[1],last[1]],mat)
         if(edge)for(let side=0;side<2;side++){
            const [x,z,y]=last[side],[u,v,g]=next[side],n=Math.ceil(Math.hypot(u-x,v-z)/.64)
            const pt=(k,up)=>{let t=k/n,X=x+(u-x)*t,Z=z+(v-z)*t;return [X,height(X,Z)+(up?y+(g-y)*t:-.083),Z]}
            for(let k=0;k<n;k++)stone(m,pt(k,true),pt(k+1,true),pt(k+1,false),pt(k,false),j%8,.53,.24)
         }
      }
      last=next
   }
 }
 function oval(x,z,rx,rz,mat,level,angle=0,start=0,end=2*pi,lip=.31){
   const pt=(k,w=0,t=level)=>{
      const f=start+(end-start)*k/48,a=(rx-w)*cos(f),b=(rz-w)*sin(f)
      return [x+a*cos(angle)-b*sin(angle),z+a*sin(angle)+b*cos(angle),t]
   }
   for(let j=0;j<48;j++){
      floor([pt(j,lip),pt(j+1,lip),[x,z,level]],mat)
      floor([pt(j,0,level+.007),pt(j+1,0,level+.007),pt(j+1,lip,level+.007),pt(j,lip,level+.007)],-6)
   }
 }
 // Main Street stop, perimeter and flared curb transitions. The eastern
 // edge of the plaza remains open to Boltwood at the event apron.
 strip([[-389,1678.72,.025],[-388.66,1676.4,.111],[-388.92,1661.3],[-388.8,1625.5],[-387.8,1613.2],[-386.4,1608.6],[-385,1606.3],[-385.3,1602.4,.031]],3.18,.124)
 strip([[-390.38,1606.96,.028],[-388.43,1606.91,.097],[-384.7,1606.9],[-360.9,1607.4],[-354.7,1607],[-347.3,1604.3],[-336.3,1604],[-334.18,1603.93,.034]],3.17,.116)
 strip([[-384.8,1603.89],[-370.2,1603.7],[-360.7,1603.06],[-353,1602.6],[-346.5,1602.71],[-334.55,1602.52]],2.85,.122)
 strip([[-385.2,1603.83],[-360.79,1603.5]],4.32,.114,-18)
 strip([[-389.87,1676.4,.048],[-386,1676.42],[-353.4,1676.9],[-335.1,1677.2],[-330.7,1681.7,.028]],3.46,.122)
 // South edge follows the outer curve of the town parking apron. Drop to
 // the existing zebra crossing at either end rather than bridging a bay.
 strip([[-389.45,1694.3,.028,1.92],[-388.5,1696.6,.092,2.18],[-385.7,1699.7,.125,2.34],
        [-382.5,1700.63],[-361.5,1700.95],[-336.5,1701.20],[-334.3,1700.51,.12,2.05],
        [-332.3,1698.71,.092,2.04],[-330.8,1695.2,.024,2.01]],2.26,.118)
 strip([[-335.1,1677.2],[-332.18,1673.8],[-333.1,1640],[-333.43,1631.9],[-334.08,1624],[-334.15,1621.89,.033]],1.86,.117)
 strip([[-318.32,1593.1],[-322.3,1594.9],[-323.18,1596.1],[-323.7,1598.1],[-323.93,1603.5,.057],[-323.23,1608.6,.05],[-322.1,1613.2],[-321.96,1621.5,.063],[-321.45,1636.5],[-321.28,1639.25,.029],[-321.16,1642.84],[-320.63,1677.4],[-321.1,1682.31,.029]],2.55,.126)
 // Public entry landing. Follow the changing grade down from the curb.
 strip([[-324.72,1609.22,.03],[-323.42,1609.15,.085],[-321.65,1609.1,.131],[-320.03,1609.02,.127],[-318.75,1608.954,.078]],5.77,.11)
 strip([[-322.1,1610.46],[-320.3,1621.7],[-319.06,1633.84]],2.28,.128)
 strip([[-323.23,1621.53,.031],[-320.28,1621.7,.118]],2.48,.112)
 strip([[-325.03,1603.31,.029],[-322.34,1603.6,.094]],2.47,.104)
 strip([[-320.78,1633.75],[-314.56,1633.19]],3.68,.12)
 oval(-332.73,1615.77,8.46,8.09,-17,.039,0,pi*.5,pi*1.5,.354)
 strip([[-333.1,1606.76,.029],[-332.18,1623.5,.027]],2.3,.036,-17,false)
 const walk=(ps,h)=>strip(soften(ps),2.4384,h,-17,false)
 walk(path(8623).reverse().concat(path(8622).slice(0,2).reverse().slice(1),path(8619).slice(-2),path(8624).slice(1),path(8621).slice(0,1)),.051)
 walk(path(8622).slice(1),.057)
 walk(path(8619).slice(0,5),.063)
 // Central table terrace, two sitting bays and the little circular garden.
 oval(-364.77,1649.19,5.02,6.54,-18,.082,.38)
 oval(-357.83,1636.02,5.2,5.25,-6,.071)
 oval(-351.48,1666.94,3.38,3.48,-18,.071)
 strip([[-355.47,1667.31],[-352.65,1667.05]],1.58,.053,-17,false)
 strip([[-366.6,1652.78],[-370.35,1648.56]],2.44,.046,-17,false)
 strip([[-363.94,1644.6],[-364.4,1640.37]],2.44,.045,-17,false)
 strip([[-361.42,1650.32],[-357.39,1652.1]],2.44,.046,-17,false)
 strip([[-363.67,1652.35],[-358.96,1663.99]],1.74,.057,-17,false)
 strip([[-358.96,1663.99],[-356.09,1665.56]],1.71,.049,-17,false)
 strip([[-373.12,1651.39],[-368.46,1656.67],[-359.87,1662.89]],1.41,.041,-17,false)
 // Three courses of quarried seating following the eastern slope.
 const terraces=[
    [[-354.45,1609.22],[-356.81,1610.9],[-355.8,1615.6],[-358.98,1620.7]],
    [[-345.93,1605.87],[-353.8,1608.1],[-350.62,1615.77],[-354.97,1625.22]],
    [[-337.9,1607.82],[-344.74,1611.4],[-343.5,1619.82],[-347.41,1624.72]]]
 for(let [i,curve]of terraces.entries()){
    const pts=bezier(...curve,i===0?10:15)
    for(let j=1;j<pts.length;j++){
       const [x,z]=pts[j-1],[u,v]=pts[j],cx=(x+u)/2,cz=(z+v)/2,size=Math.hypot(u-x,v-z)
       const y=height(cx,cz)
       m.frame(cx,y,cz,Math.atan2(v-z,u-x))
       m.box(0,.091,0,size-.012,.539,.541,['#aaa39a','#a19889','#aca8a2','#a89a85'][(3*j+i)%4])
       m.box(0,.373,0,size-.01,.096,.583,'#c6bcb0')
    }
 }
 furniture(m,instances)
}
function furniture(m,instances){
 const at=(x,z,t=0,h=0)=>m.frame(x,height(x,z)+h,z,t)
 const tube=(a,b,r=.026,color=iron,n=8)=>m.rod(a,b,r,r,color,n)
 const bench=(x,z,t)=>{
    at(x,z,t,.065)
    for(let j=-1;j<=1;j+=2){
       const u=j*.772
       for(let v of [-.181,.172])m.box(u,.183,v,.058,.548,.059,iron)
       tube([u,.372,-.241],[u,.931,-.33],.038)
       tube([u,.437,.146],[u,.646,.146])
       tube([u,.646,.146],[u,.646,-.275])
       m.box(u,.398,0,.064,.066,.523,iron)
    }
    for(let j=0;j<6;j++){
       m.box(0,.456,-.209+j*.083,1.974,.052,.073,wood)
       m.box(0,.521+j*.076,-.235-j*.011,1.974,.063,.05,wood)
    }
 }
 bench(-318,1616.91,1.51);bench(-317.69,1626.81,1.51)
 bench(-355.39,1636.56,1.52);bench(-357.16,1639.7,2.82)
 bench(-351.22,1669.37,3.03)
 for(let k=0;k<5;k++){
    at(-319.23,1612.14+.73*k,1.55)
    for(const q of [-.348,.348])tube([0,-.13,q],[0,.718,q],.031,iron)
    for(let j=0;j<9;j++){
      const p=i=>[0,.718+.316*sin(i*pi/9),.348*cos(i*pi/9)]
      tube(p(j),p(j+1),.031)
    }
 }
 // Timber picnic tables on the central paver oval.
 for(let [x,z,t]of [[-363.49,1645.58,.31],[-363.29,1648.62,.34],[-366.78,1649.66,1.995],[-365.02,1652.94,.294]]){
    at(x,z,t,.084)
    for(let q of [-1,1]){
       for(let dir of [-1,1])tube([q*.643,-.081,dir*.67],[q*.643,.742,dir*.187],.048)
       m.box(q*.643,.38,0,.092,.081,1.741,iron)
       for(let k=0;k<3;k++)m.box(0,.465,q*(.606+.111*k),1.936,.069,.103,wood)
    }
    for(let k=-3;k<=3;k++)m.box(0,.759,k*.112,1.94,.07,.102,k%3?wood:'#916a4e')
 }
 // Two inferred multi-space kiosks near the ends of the new walks.
 // Keep the whole centre clear between the two lowered curb pairs.
 for(const [x,z,a] of [[-380.55,1677.71,.01],[-349.62,1700.16,Math.PI+.01]]){
   at(x,z,a,.112)
   m.box(0,.072,0,.612,.144,.449,'#89897f')
   m.box(0,.816,0,.412,1.43,.307,'#32464d')
   m.box(0,1.35,.04,.46,.632,.359,'#233238')
   m.box(0,1.752,.04,.48,.303,.369,'#347287')
   m.box(0,1.923,.023,.527,.053,.43,'#21292f')
   raised(m,'P',0,1.654,.226,.147,.197,'#f3f5f3',0)
   m.box(0,1.46,.226,.341,.201,.03,'#9ea8a5')
   m.box(0,1.461,.246,.303,.164,.022,'#202c34')
   m.box(0,1.277,.233,.269,.032,.017,'#e6d3a2')
   for(let j=0;j<3;j++)for(let k=0;k<5;k++)m.box(-.11+k*.055,1.218-j*.053,.226,.03,.032,.022,'#929f9b')
 }
 bench(-384.4,1673.61,Math.PI)
 // The barrel and recycling bin placements come from streetscape.mjs.
 for(let [x,z]of [[-360.1,1607.97],[-383.99,1615.74],[-340.55,1625.09],[-334.76,1664],[-360.2,1655.38],[-386.41,1669],[-385.2,1675.26],[-338.22,1701.92],[-320.41,1632.53],[-346.81,1603.37],[-318.18,1614.85]]){
   at(x,z)
   for(let [a,b,r,g,color]of [[-.21,.47,.185,.143,iron],[.47,1.044,.122,.115,iron],[1.044,3.961,.087,.064,iron],[3.96,4.19,.098,.23,iron],[4.19,4.72,.193,.273,'#e7dfcd'],[4.728,4.972,.352,.048,iron]]){
      m.rod([0,a,0],[0,b,0],r,g,color,12)
   }
   for(let y of [.42,1.06,3.777,4.18,4.713])tube([0,y-.028,0],[0,y+.026,0],y<4?.149:y>4.5?.301:.236,bronze,12)
   for(let j=0;j<6;j++)tube([.194*cos(j*pi/3),4.16,.194*sin(j*pi/3)],[.28*cos(j*pi/3),4.75,.28*sin(j*pi/3)],.016)
   m.ball(0,4.99,0,.082,.112,.082,iron,true)
 }
 for(let [x,z,h]of [[-318.38,1629.47,20.3],[-370.52,1612.72,12.4]]){
   at(x,z)
   tube([0,-.13,0],[0,.31,0],.25,grey,16)
   m.rod([0,.29,0],[0,h,0],.095,.044,'#c6c0b6',14)
   m.ball(0,h,0,.103,.106,.103,'#b09851',true)
   for(let j=0;j<16;j++){
     const p=(i,v)=>[.11*sin(i*.624)+v*.065,h-.41-i*.135-v*.97,-i*.102-v*.106]
     m.quad(p(j,0),p(j+1,0),p(j+1,1),p(j,1),h>15?'#547690':'#e2dacc')
   }
 }
 // The measured Main Street shelter and its sign are in transit.mjs.
 bikeShare(m)
 for(const {id,x,z,yaw}of commonParking)instances.push([id,x,height(x,z)+.012,z,yaw,.92,1,.94])
 // Mature trees south of the terrace. Infer trunks from the canopy and
 // spring shadows and pass the local 2015 lidar peak to the native LODs.
 for(let [id,x,z,peak,w]of [
   [9,-382.73,1638.15,13.2,1.04],[12,-379.6,1644.78,13.6,.98],
   [8,-365.58,1631.58,13.2,.92],[13,-340.7,1631.82,17.6,1.04],
   [16,-338.51,1644.82,15,.92],[7,-349.58,1648.48,21.8,1.34],
   [15,-344.28,1654.9,21.6,1.23],[6,-336.94,1653.54,16.4,1.07],
   [10,-369.39,1661.8,22.8,1.46],[11,-363.31,1667.49,22.8,1.15],
   [18,-369.5,1671.5,20.6,1.19],[14,-345.15,1664.83,16.2,1.08],
   [17,-338.3,1672.23,19.2,1.21],[13,-337.2,1660.25,21,1.23],
   [9,-353.88,1658.65,23.6,1.15],[19,-353.37,1641.89,18.8,1.13]
 ]){
   instances.push([id,x,height(x,z)-.082,z,z%pi,w,1,w*.96,peak])
 }
 // New planting near the amphitheater and the Town Hall front lawn.
 for(let [id,x,z,k]of [[17,-373.7,1624.68,.92],[16,-367.46,1627.69,.84],[19,-345.88,1634.39,.81],[15,-317.66,1623.17,.57]]){
   instances.push([id,x,height(x,z)-.099,z,z%pi,k*.86,k,k*.86])
 }
}
