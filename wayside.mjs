// Roadside furniture. Each model is shared across the whole world, and
// the sites use only local projected metres and yaw. No per-block mesh.
import {Model} from '../src/models.js'
import {sites,spans} from './wayside-data.mjs'
import {height} from './graded-height.mjs'
import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const iron='#343838',oxide='#514c44',zinc='#98998d',steel='#727872',dark='#262827'
const gear='#879188',seal='#292f32',palette=['#665041','#705948','#76604c','#795e47','#715541','#6e5745']
function shell(m,y,large,near){
 const length=large?2.31:2.08
 const arm=[[.10,y,0],[.7,y+.25,0],[1.31,y+.401,0],[length-.25,y+.405,0]]
 for(let j=1;j<arm.length;j++)m.rod(arm[j-1],arm[j],.054,.041,steel,near?10:5)
 m.rod([.1,y-.47,0],[1.18,y+.373,0],.029,.028,zinc,near?7:4)
 if(near){
    m.box(.15,y-.224,0,.065,.711,.195,steel)
    for(const h of [y-.46,y]){
      m.rod([.02,h,0],[.251,h,0],.067,.058,iron,9)
      m.rod([0,h-.037,0],[0,h+.041,0],.164,.164,oxide,14)
      for(const z of [-.051,.051])m.box(.19,h+.065,z,.015,.033,.026,zinc)
    }
    m.box(length-.264,y+.405,0,.222,.102,.138,zinc)
    m.ball(length,y+.449,0,.409,.131,.196,'#8f958f',true)
    m.box(length-.17,y+.569,0,.052,.078,.065,iron)
    for(let j=-2;j<=2;j++)m.box(length-.182+j*.037,y+.527,0,.013,.061,.275,'#767c76')
 }else m.box(length,y+.445,0,.746,.135,.338,steel)
 m.box(length,y+.392,0,.713,.039,.33,seal)
 // The diffusing lens is one shared mesh with its own emission setting.
}
function tapered(m,near){
 const n=near?20:8
 const point=(i,y,r)=>[Math.sin(i*2*Math.PI/n)*r,y,Math.cos(i*2*Math.PI/n)*r]
 for(let i=0;i<n;i++){
    const tone=palette[(i*13+Math.floor(i/5)*3)%palette.length]
    const ring=near?[[-.45,.177,'#3b322a'],[.116,.17,'#514537'],[.751,.162,tone],[10.27,.112,null]]:[[-.45,.169,tone],[10.27,.112,null]]
    for(let j=1;j<ring.length;j++){
       const [u,w,shade]=ring[j-1],[v,h]=ring[j]
       m.quad(point(i,u,w),point(i+1,u,w),point(i+1,v,h),point(i,v,h),shade)
    }
    m.tri([0,10.27,0],point(i,10.27,.112),point(i+1,10.27,.112),'#8b735c')
 }
 if(!near)return
 for(let i=0;i<12;i++){
    let t=i*1.593,y=.245+(i*29%21)*.307
    let r=y<.75?.171-.011*(y-.116):.163-.00524*(y-.751)
    const end=y+.295+(i*19%15)*.059
    // Fine splits sit just above the correct tapered face.
    m.tri(point(t,y,r+.003),point(t+.084,y+.086,r+.003),point(t+.01,end,r-.001),'#46372e')
 }
}
function column(m,near){
 m.box(0,-.118,0,.565,.52,.565,'#a19d8e')
 m.box(0,.158,0,.462,.044,.462,iron)
 if(near){
    for(const x of [-.17,.17])for(const z of [-.17,.17])
      m.rod([x,.166,z],[x,.224,z],.029,.025,zinc,6)
    m.rod([0,.163,0],[0,.73,0],.182,.153,iron,14)
    m.rod([0,.677,0],[0,.73,0],.163,.159,steel,14)
    m.box(.128,1.04,0,.026,.285,.091,iron)
 }
 m.rod([0,.18,0],[0,7.61,0],.132,.071,'#535d5a',near?12:7)
 shell(m,7.21,false,near)
}
function timber(m,lit,near){
 tapered(m,near)
 m.box(0,9.655,0,2.293,.169,.159,'#887057')
 for(const sign of [-1,1])
    m.rod([0,8.797,.099],[.859*sign,9.642,.099],.036,.031,steel,near?6:4)
 for(const x of [-.911,0,.911]){
    m.rod([x,9.684,0],[x,10.045,0],.043,.047,iron,6)
    if(near){
       for(let j=0;j<3;j++)m.rod([x,9.788+j*.09,0],[x,9.85+j*.09,0],.095,.062,'#586963',9)
       m.box(x,9.615,.09,.063,.063,.039,steel)
    }
 }
 if(near){
   for(const y of [1.621,6.515,9.271])m.rod([0,y,0],[0,y+.047,0],y<3?.17:.149,y<3?.17:.149,iron,18)
   m.box(.16,1.36,0,.014,.211,.094,'#b9a585')
   m.box(.17,1.395,0,.009,.109,.066,'#49423b')
   m.box(.169,1.28,0,.009,.035,.055,'#dfbb3f')
   m.rod([-.13,6.572,0],[.192,6.572,0],.053,.047,steel)
 }
 if(lit)shell(m,7.523,true,near)
}
function transformer(m){
 m.rod([-.397,7.224,0],[-.397,8.035,0],.216,.217,gear,14)
 for(const h of [7.248,7.944]){
    m.rod([-.397,h,0],[-.397,h+.045,0],.228,.228,steel,14)
    m.box(-.148,h,0,.204,.083,.068,iron)
 }
 m.rod([-.397,8.031,0],[-.397,8.073,0],.241,.234,zinc,14)
 for(let j=0;j<4;j++)m.rod([-.397,8.04+j*.055,0],[-.397,8.119+j*.055,0],.06,.041,iron,7)
 const path=[[-.397,8.28,0],[-.466,8.443,0],[-.6,8.54,0],[-.68,9.114,0],[-.745,9.94,0],[-.911,10.042,0]]
 for(let i=1;i<path.length;i++)m.rod(path[i-1],path[i],.016,.016,dark,5)
 m.box(-.398,7.716,.219,.143,.082,.015,'#c9c8af')
}
// The instance x axis joins the taps. A one-metre catenary is scaled to
// the span at draw time. Each end is exact even when the street climbs.
function cable(m,slack,r){
 const at=(t,y,z)=>[t,-slack*40*4*t*(1-t)+y,z]
 const ring=[[r,0],[0,r],[-r,0],[0,-r]]
 for(let i=0;i<14;i++)for(let k=0;k<4;k++){
    const a=i/14,b=(i+1)/14,u=ring[k],v=ring[(k+1)%4]
    m.quad(at(a,...u),at(a,...v),at(b,...v),at(b,...u),dark)
 }
}
const kit=[]
function add(make){
 const m=new Model();make(m)
 const n=m.pos.length
 assert(n%9===0&&n===m.col.length&&m.pos.every(Number.isFinite))
 let v=new Float32Array(n*2);v.set(m.pos);v.set(m.col,n)
 kit.push(Buffer.from(v.buffer))
}
for(const near of [true,false]){
 add(m=>timber(m,false,near));add(m=>timber(m,true,near));add(m=>column(m,near))
}
add(transformer)
add(m=>m.ball(0,0,0,.246,.092,.149,'#fff7dc',true))
add(m=>cable(m,.016,.013))
add(m=>cable(m,.023,.021))
const index=JSON.parse(read('Unity/Assets/StreamingAssets/Amherst/index.bin'))
const blocks=new Map()
function group(x,z){
 const k=[Math.floor(x/144),Math.floor(z/144)].join()
 assert(index[k],'missing tile '+k)
 if(!blocks.has(k))blocks.set(k,{posts:[],wires:[]})
 return blocks.get(k)
}
const transformers=new Set()
for(const p of sites.values()){
 const [id,type,x,z,a]=p
 const kind=['POLE','POLE-LT','LIGHT'].indexOf(type)
 assert(kind>=0)
 // Vary equipment on longer runs. Keep the housings off the street side.
 const tank=kind<2&&id%7===1
 if(tank)transformers.add(id)
 group(x,z).posts.push([x,z,a,kind+(tank?4:0),id])
}
const taps=([id,type,x,z,a],slot)=>{
 const side=[-.911,0,.911,0][slot]
 return [x+Math.cos(a)*side,z+Math.sin(a)*side]
}
let kept=0,minGap=Infinity
for(const [a,b] of spans){
 const u=sites.get(a),v=sites.get(b)
 const h=height(u[2],u[3]),j=height(v[2],v[3])
 let gap=Infinity
 for(let i=0;i<4;i++){
    const [x,z]=taps(u,i),[r,s]=taps(v,i),d=Math.hypot(r-x,s-z)
    for(let k=0;k<=Math.ceil(d*2);k++){
       const t=k/Math.ceil(d*2)
       const y=h+t*(j-h)+(i===3?6.572:10.045)-(i===3?.023:.016)*d*4*t*(1-t)
       gap=Math.min(gap,y-height(x+(r-x)*t,z+(s-z)*t))
    }
 }
 if(gap<4.91)continue
 minGap=Math.min(minGap,gap)
 group((u[2]+v[2])*.5,(u[3]+v[3])*.5).wires.push([u[2],u[3],u[4],v[2],v[3],v[4]])
 kept++
}
const u32=n=>{const b=Buffer.alloc(4);b.writeUInt32LE(n);return b}
const parts=[Buffer.from('WAY1'),u32(kit.length),...kit.flatMap(q=>[u32(q.length),q]),u32(blocks.size)]
for(const [k,{posts,wires}] of blocks){
 const [x,z]=k.split(',').map(Number)
 const data=Buffer.alloc(8+posts.length*16+wires.length*24)
 data.writeInt16LE(x);data.writeInt16LE(z,2);data.writeUInt16LE(posts.length,4);data.writeUInt16LE(wires.length,6)
 let i=8
 for(const [x,z,a,kind,id] of posts){
    data.writeFloatLE(x,i);data.writeFloatLE(z,i+4);data.writeFloatLE(a,i+8)
    data.writeUInt16LE(kind,i+12);data.writeUInt16LE(id,i+14);i+=16
 }
 for(const wire of wires)for(const q of wire){data.writeFloatLE(q,i);i+=4}
 assert(i===data.length);parts.push(data)
}
const packet=Buffer.concat(parts)
write('Unity/Assets/Resources/Wayside.bytes',packet)
const summary={posts:sites.size,lights:[...sites.values()].filter(p=>p[1]!=='POLE').length,
 transformers:transformers.size,spans:kept,minGap,tiles:blocks.size,triangles:kit.map(q=>q.length/72),bytes:packet.length}
console.log(summary)
mkdirSync('output/wayside-study',{recursive:true})
write('output/wayside-study/kit.json',JSON.stringify(summary,null,2)+'\n')
