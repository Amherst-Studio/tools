// Original shared, metre-scale street hardware. The front of each unit
// faces +Z in source space and -Z in the native local coordinate frame.
import {Model} from '../src/models.js'
import {writeFileSync as write} from 'node:fs'
const cases=[],tau=Math.PI*2
function part(name){
 const m=new Model()
 cases.push({name,m})
 return m
}
const shell='#283031',hood='#1b2022',lip='#404746',dark='#101619',seam='#0f1212',grey='#5f6565',silver='#acb0a9',brass='#aaa17b',black='#111514',chrome='#d3d4cc',sun='#f8c02b'
function outline(x,y,w,h,r){
 const points=[]
 for(let j=0;j<4;j++)for(let i=0;i<=3;i++){
    const a=tau*.25*(j-1+i/3)
    points.push([x+(j===0||j===1?1:-1)*(w/2-r)+r*Math.cos(a),y+(j===0||j===3?-1:1)*(h/2-r)+r*Math.sin(a)])
 }
 for(let j=0;j<points.length;j++){
    const [u,v]=points[j],[a,b]=points[(j+1)%points.length],[e,f]=points[(j+2)%points.length]
    if((a-u)*(f-b)-(b-v)*(e-a)<=0)throw Error('folded or collapsed panel edge')
 }
 return points
}
function pan(m,x,y,z,w,h,d,r,c,bevel=.004){
 const t=Math.min(d*.4,bevel,r*.6)
 const ring=(q,k)=>outline(x,y,w-2*q,h-2*q,r-q).map(([u,v])=>[u,v,z+k])
 const o=ring(t,-d*.5),a=ring(0,-d*.5+t),b=ring(0,d*.5-t),e=ring(t,d*.5)
 for(let j=0;j<e.length;j++){
    const k=(j+1)%e.length
    if(j>0&&k)m.tri(e[0],e[j],e[k],c)
    if(j>0&&k)m.tri(o[0],o[k],o[j],c)
    for(const [p,q]of [[o,a],[a,b],[b,e]])m.quad(p[j],p[k],q[k],q[j],c)
 }
}
function axial(m,x,y,z,Z,w,b,c,n=14){
 m.rod([x,y,z],[x,y,Z],w,b,c,n)
 const rim=i=>[x+b*Math.cos(tau*i/n),y+b*Math.sin(tau*i/n),Z]
 for(let j=0;j<n;j++)m.tri([x,y,Z],rim(j),rim(j+Math.sign(Z-z)),c)
}
function hex(m,x,y,z,face=1,size=.012){axial(m,x,y,z,z+face*.011,size,size,silver,6)}
function hoodArc(m,y,z,r,depth){
 const point=(j,w,k)=>{
    const a=-.31+j*(Math.PI+.62)/16
    return [Math.cos(a)*w,y+Math.sin(a)*w,z+k*depth*(.85+.15*Math.sin(a))]
 }
 for(let j=0;j<16;j++){
    const a=point(j,r,0),b=point(j+1,r,0),c=point(j+1,r,1),d=point(j,r,1)
    const A=point(j,r-.009,0),B=point(j+1,r-.009,0),C=point(j+1,r-.009,1),D=point(j,r-.009,1)
    m.quad(a,b,c,d,shell);m.quad(A,D,C,B,black);m.quad(d,c,C,D,lip)
    if(j===0)m.quad(a,d,D,A,lip)
    if(j===15)m.quad(b,B,C,c,lip)
 }
}
// Each hinged door wraps around a separate rear casting. A louver over
// the lens leaves the bottom open even on a steep approach.
function housing(m,plate){
 if(plate){
    pan(m,0,0,-.073,.66,1.56,.038,.074,grey)
    pan(m,0,0,-.051,.649,1.547,.014,.064,sun)
    pan(m,0,0,-.042,.561,1.458,.016,.051,hood)
    for(let s of [-1,1]){
      for(let y of [-.615,0,.615])hex(m,.242*s,y,-.092,-1)
      m.box(s*.219,0,-.097,.019,1.316,.014,lip)
    }
 }
 for(let y of [-.435,0,.435]){
    pan(m,0,y,-.08,.365,.404,.232,.065,shell,.023)
    pan(m,0,y,-.189,.312,.334,.084,.061,lip,.026)
    pan(m,0,y,-.231,.271,.285,.024,.052,shell,.012)
    for(let j=-2;j<=2;j++)m.box(0,y+j*.041,-.246,.205,.012,.014,lip)
    for(let s of [-1,1]){
       for(let k of [-1,1])hex(m,s*.134,y+.133*k,-.226,-1)
       m.box(s*.106,y+.192,-.105,.087,.08,.125,shell)
    }
    pan(m,0,y,.025,.41,.411,.086,.035,lip,.012)
    pan(m,0,y,.068,.39,.392,.037,.028,hood)
    axial(m,0,y,.082,.098,.182,.172,seam,28)
    axial(m,0,y,.098,.112,.172,.163,lip,28)
    axial(m,0,y,.112,.117,.161,.161,dark,28)
    hoodArc(m,y,.09,.174,.275)
    for(let k of [-1,1]){
       m.rod([-.206,y+k*.123-.034,.042],[-.206,y+k*.123+.034,.042],.018,.018,grey,8)
       m.box(.194,y+k*.129,.068,.045,.061,.033,grey)
       hex(m,.198,y+k*.129,.085)
    }
 }
 for(let s of [-1,1]){
    m.rod([0,.623*s,-.104],[0,.706*s,-.104],.058,.055,shell,12)
    m.rod([0,.681*s,-.104],[0,.703*s,-.104],.071,.071,grey,12)
 }
}
housing(part('overhead'),true);housing(part('side'),false)
{
 const m=part('hanger')
 for(let s of [-1,1]){
    m.rod([s*.069,-.253,-.11],[s*.069,-.012,0],.016,.016,grey,8)
    m.box(0,-.212*s*.15,0,.324,.028,.119,silver)
    hex(m,s*.119,.026,.059)
 }
 m.rod([0,-.23,-.104],[0,.013,0],.032,.033,shell,10)
 m.rod([0,-.186,-.079],[0,-.155,-.07],.073,.073,grey,12)
 // The service loop enters through the rear of the upper section.
 let a=[-.12,.014,0]
 for(let j=1;j<=10;j++){
    const f=j/10,b=[-.12*(1-f)-.191*Math.sin(f*Math.PI),-.42*f+.048*Math.sin(f*tau),-.236*f]
    m.rod(a,b,.01,.01,dark,6);a=b
 }
}
{
 const m=part('base')
 const ring=(a,b,w,r,c)=>m.rod([0,a,0],[0,b,0],w,r,c,16)
 ring(-.417,.16,.336,.328,'#97978d')
 ring(.159,.192,.345,.345,'#b6b1a4')
 ring(.192,.236,.278,.279,grey);ring(.234,.519,.214,.152,lip)
 ring(.464,.671,.156,.142,grey);ring(.637,.719,.151,.151,silver)
 for(let j=0;j<8;j++){
    const a=tau*j/8,x=.242*Math.cos(a),z=.242*Math.sin(a)
    m.rod([x,.23,z],[x,.291,z],.031,.031,silver,6)
    m.rod([x,.28,z],[x,.303,z],.015,.015,grey,8)
 }
 pan(m,0,.875,.097,.14,.24,.025,.031,lip)
 for(let y of [.791,.96])hex(m,0,y,.11)
}
{
 const m=part('anchor')
 for(const y of [-.185,.184])m.rod([0,y-.028,0],[0,y+.028,0],.139,.139,silver,14)
 m.box(-.145,0,0,.067,.497,.282,grey);m.box(-.191,0,0,.049,.441,.235,lip)
 for(const y of [-.15,.15])for(let s of [-1,1])hex(m,-.141,y,.14*s,s,.022)
 m.rod([0,.103,0],[0,.282,0],.112,.121,grey,16)
 m.rod([0,.281,0],[0,.337,0],.129,.068,lip,16)
 m.rod([-.206,0,0],[-.604,0,0],.119,.077,grey,16)
 m.rod([-.206,-.217,0],[-.745,0,0],.022,.022,grey,8)
}
{
 const m=part('walkBox')
 pan(m,0,0,0,.682,.489,.249,.05,shell,.022)
 pan(m,0,0,-.121,.602,.42,.066,.044,lip,.015)
 for(let j=0;j<5;j++)m.box(0,-.124+.061*j,-.162,.412,.023,.019,shell)
 pan(m,0,0,.108,.687,.501,.082,.025,lip)
 pan(m,0,0,.148,.652,.466,.031,.023,hood)
 pan(m,0,0,.163,.608,.389,.012,.014,'#090e11')
 m.box(0,.227,.227,.678,.025,.23,hood)
 for(let s of [-1,1]){
   m.box(s*.328,.035,.218,.021,.381,.157,hood)
   for(let side of [-1,1])hex(m,s*.317,side*.208,.168)
 }
}
{
 const m=part('push')
 pan(m,0,0,0,.131,.236,.087,.042,'#d69918',.012)
 pan(m,0,0,.038,.12,.221,.033,.038,sun)
 axial(m,0,-.026,.051,.07,.05,.048,black)
 axial(m,0,-.026,.068,.084,.041,.039,silver)
 axial(m,0,-.026,.084,.091,.034,.034,chrome)
 for(let y of [.088,-.09])hex(m,0,y,.053,1,.005)
 m.box(0,.064,.057,.062,.014,.007,hood)
 m.tri([.017,.045,.061],[.047,.064,.061],[.017,.083,.061],dark)
}
{
 const m=part('walkPost')
 for(const [y,H,r,s,c] of [[-.19,.17,.216,.197,'#96958a'],[.167,.204,.198,.192,silver],[.204,.46,.123,.091,grey],[.46,2.89,.074,.062,grey],[2.89,2.953,.078,.078,silver],[2.953,2.999,.082,.036,lip]]){
   m.rod([0,y,0],[0,H,0],r,s,c,12)
 }
 for(let j of [1.01,1.244,1.32,1.63,2.387,2.581])m.rod([0,j,0],[0,j+.02,0],.079,.078,silver,12)
}
// Light guides for the two independent symbols and the timer. Size the
// strokes in metres so the display remains legible from the far sidewalk.
{
 const m=part('walk'),w='#ffffff'
 axial(m,.026,.115,-.003,.004,.028,.028,w,14)
 const stroke=(a,b,r)=>m.rod([...a,0],[...b,0],r,r,w,9)
 stroke([.009,.064],[-.012,-.014],.028)
 for(const [a,b,c]of [[[.006,.062],[.045,.013],[.085,.008]],[[.003,.061],[-.051,.027],[-.069,-.013]],
                       [[-.012,-.01],[.034,-.065],[.066,-.13]],[[-.012,-.01],[-.032,-.08],[-.075,-.132]]]){
    stroke(a,b,.016);stroke(b,c,.015)
 }
}
{
 const m=part('hand'),c='#ffffff'
 pan(m,.018,-.056,0,.155,.148,.01,.046,c)
 for(let i=0;i<4;i++){
    const y=[.117,.144,.125,.092][i]
    pan(m,-.045+.041*i,y*.48,0,.033,y*1.12,.01,.016,c)
 }
 m.rod([-.024,-.082,0],[-.106,.016,0],.025,.018,c,10)
}
for(let i=0;i<10;i++){
 const m=part('digit'+i)
 const segments=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg']
 for(const code of segments[i]){
    const [x,y,vertical]=({a:[0,2],b:[1,1,1],c:[1,-1,1],d:[0,-2],e:[-1,-1,1],f:[-1,1,1],g:[0,0]})[code]
    m.box(x*.052,y*.057,0,vertical?.021:.09,vertical?.094:.02,.009,'#ffffff')
 }
}
const meta=Buffer.from(JSON.stringify(cases.map(({name,m})=>({name,n:m.pos.length/9}))))
const len=Buffer.alloc(4);len.writeUInt32LE(meta.length)
const buffers=[len,meta]
for(const {name,m} of cases){
 assertMesh(name,m)
 buffers.push(Buffer.from(Float32Array.from(m.pos).buffer),Buffer.from(Float32Array.from(m.col).buffer))
}
function assertMesh(name,m){
 if(!m.pos.every(Number.isFinite)||!m.col.every(Number.isFinite)||!m.pos.length||m.pos.length%9||m.col.length!==m.pos.length)throw Error(name)
 console.log(name,m.pos.length/9,'triangles')
}
write('Unity/Assets/Resources/SignalSet.bytes',Buffer.concat(buffers))
