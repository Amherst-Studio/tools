// Refine the shared houses only. Keep their footprint, wall height, roof
// pitch, two paint keys and exact deck envelope. Authored addresses retain
// their own meshes and the browser kit is independent of these variants.
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import {Color} from 'three'
import {Model} from '../src/models.js'
import {random} from '../src/geo.js'
import assert from 'node:assert/strict'
const file='Unity/Assets/StreamingAssets/Amherst/kit.bin',old=read(file),parts=[]
const ivory='#e3dfcd',white='#f4f0e3',edge='#b4b1a6',shadow='#383938',metal='#62635e',brick='#885349'
function home(buf,j,compact){
 const f=new Float32Array(buf.buffer,buf.byteOffset,buf.length/4),half=f.length/2
 const color=i=>'#'+new Color(...f.subarray(half+i*3,half+i*3+3)).getHexString()
 const wall=color(36),roof=color(75),h=j<7?3.25:5.97,peak=h+3.85
 const trim=['#394941','#334254','#edead9','#493933','#4b393a','#485354','#394245'][j%7]
 const door=['#744131','#1d393b','#36434e','#574037','#803d36','#263440'][j%6]
 const m=new Model(),b=(...a)=>m.box(...a),r=random(8124+17*j)
 const panel=(a,y,z,w,d,ink)=>m.quad([a-w/2,y-d/2,z],[a+w/2,y-d/2,z],[a+w/2,y+d/2,z],[a-w/2,y+d/2,z],ink)
 function sill(x,y,z,w,d,shutters){
    // The back of the frame is in shadow, the glass sits behind the projecting sill.
    b(x,y,z+.028,w+.218,d+.205,.085,edge)
    b(x,y,z+.082,w+.046,d+.033,.032,shadow)
    const slot=(j*3+Math.floor(16*r()))%16
    const paper=(x,y,s,t)=>m.vert(x,y,z+.106,{r:-1,g:(slot%4+.026+s*.948)*.25,b:1-(Math.floor(slot/4)+.026+t*.948)*.25})
    const l=x-w/2,h=x+w/2,t=y+d/2,v=y-d/2
    paper(l,v,0,1);paper(h,v,1,1);paper(h,t,1,0)
    paper(h,t,1,0);paper(l,t,0,0);paper(l,v,0,1)
    b(x,v-.078,z+.085,w+.347,.118,.196,ivory)
    b(x,t+.079,z+.077,w+.318,.101,.157,ivory)
    if(shutters)for(let s of [-1,1]){
       const a=x+s*(w/2+.326)
       b(a,y,z+.052,.358,d+.142,.095,trim)
       for(let k of [-1,1])panel(a,y+d*.247*k,z+.104,.277,d*.423,shadow)
       for(let k=-4;k<=4;k++)if(k!==0)panel(a,y+d*.091*k,z+.108,.275,.048,trim)
    }
 }
 function portico(sign){
    const front=sign>0
    b(0,1.415,5.542,1.38,2.41,.138,ivory)
    b(0,1.374,5.619,1.119,2.29,.054,door)
    b(0,.31,5.619,1.28,.094,.16,edge)
    for(let k of [-1,1]){
       for(let l of [0,1]){
          panel(k*.248,.728+.61*l,5.65,.417,.535,shadow)
          panel(k*.248,.731+.61*l,5.654,.361,.475,door)
       }
       b(k*.225,2.07,5.658,.403,.6,.022,'#596061')
       for(let i of [-1,0,1])panel(k*.225,2.07+.25*i,5.675,.411,.034,ivory)
       b(k*.669,1.46,5.63,.13,2.38,.131,white)
    }
    b(.453,1.35,5.686,.106,.29,.084,'#9f8157')
    b(-.958,2.089,5.606,.16,.307,.184,metal)
    b(-.958,2.093,5.667,.127,.195,.122,'#ccc09e')
    b(0,2.64,5.617,1.73,.14,.154,ivory)
    if(!front)return
    if(compact){
        b(0,-.14,5.68,2.02,.639,.57,'#827b70')
        b(0,.251,5.64,2.08,.114,.54,'#b5aba0')
        b(0,2.88,5.66,2.42,.14,.61,ivory)
        b(0,2.976,5.683,2.51,.09,.68,roof)
        for(const s of [-1,1])m.rod([s*.94,2.36,5.55],[s*.94,2.82,5.905],.053,.053,ivory,5)
        return
    }
    b(0,-.465,6.45,4.61,1.43,2.24,'#726d66')
    b(0,.263,6.45,4.605,.115,2.239,'#c0b09a')
    b(0,2.843,6.37,4.51,.209,2.257,edge)
    b(0,2.947,6.37,4.56,.105,2.266,ivory)
    for(const s of [-1,1]){
       b(1.898*s,1.51,7.31,.178,2.665,.178,ivory)
       for(const y of [.45,2.627])b(1.898*s,y,7.31,.291,.24,.291,white)
       if(j%3!==1){
          for(const y of [.47,1.135])b(1.326*s,y,7.355,1.127,.083,.095,ivory)
          for(let q=0;q<6;q++)b((.841+q*.171)*s,.81,7.36,.047,.61,.047,edge)
          b(.776*s,.805,7.355,.107,1,.107,ivory)
       }
    }
    if(j%3===0||j===8||j===10){
       m.tri([-2.28,2.994,7.484],[2.28,2.994,7.484],[0,3.931,7.484],wall)
       for(const s of [-1,1]){
          const x=2.3*s
          m.quad([0,3.96,5.29],[0,3.96,7.56],[x,3.012,7.56],[x,3.012,5.29],roof)
          m.rod([x,3.009,7.504],[0,3.945,7.504],.091,.091,ivory,4)
       }
    }else b(0,3.034,6.37,4.601,.118,2.27,roof)
 }
 // Match the native material decoder's first cladding and shingle vertices.
 b(0,-1.28,0,16.063,3.07,11.07,'#77766c')
 b(0,h/2,0,16,h,11,wall)
 for(const sign of [1,-1]){
    m.frame(0,0,0,sign===1?0:Math.PI)
    m.tri([8,h,5.5],[8,h,-5.5],[8,peak,0],wall)
    m.quad([-8.36,h-.13,5.92],[8.36,h-.13,5.92],[8.36,peak+.14,0],[-8.36,peak+.14,0],roof)
    b(0,h-.142,5.898,16.735,.195,.144,ivory)
    b(0,h-.073,5.973,16.63,.117,.08,edge)
    b(0,h-.196,5.649,16.16,.069,.48,edge)
    b(0,.244,5.53,16.09,.096,.106,edge)
    for(let s of [-1,1]){
       b(7.963*s,h*.5,5.49,.178,h,.173,white)
       b(7.736*s,h*.49,5.591,.083,h*.965,.097,edge)
       m.rod([7.736*s,h-.39,5.6],[7.736*s,h-.12,5.937],.063,.062,edge,5)
       m.rod([7.736*s,.34,5.6],[7.736*s,.09,5.661],.064,.06,metal,5)
       m.rod([8.36,h-.079,5.92*s],[8.36,peak+.075,0],.126,.13,ivory,4)
    }
    for(let floor=0;floor<1+(j>=7);floor++){
       const y=1.779+2.72*floor
       const wide=[2,5,7,10,12].includes(j)
       for(let x of [-5.81,-3.01,0,3.01,5.81]){
          if(x===0&&!floor)continue
          if(wide&&x!=0&&Math.abs(x)<4)continue
          if(wide&&x!==0){
             for(let u of [-1,1])sill(4.75*Math.sign(x)+u*.741,y,5.5,1.17,1.401,false)
          }else sill(x,y,5.5,j%3===1?1.286:1.129,1.486,j%4!==2&&sign>0)
       }
    }
    portico(sign)
    m.frame(0,0,0,-sign*Math.PI/2)
    for(let i=0;i<(j<7?1:2);i++)for(let s of [-1,1])sill(2.775*s,1.776+i*2.72,8,1.035,1.376,false)
    b(0,h+1.139,8,.85,.922,.139,ivory)
    b(0,h+1.139,8.086,.69,.79,.062,shadow)
    for(let i=-3;i<=3;i++)panel(0,h+1.139+.098*i,8.12,.68,.059,edge)
 }
 m.frame()
 b(0,peak+.135,0,16.752,.162,.246,roof)
 const chimney=j%2===0?-6.1:5.61
 b(chimney,peak-.905,-1.325,.92,3.54,.928,brick)
 b(chimney,peak+.728,-1.325,1.085,.229,1.095,'#744338')
 b(chimney,peak+.912,-1.325,1.12,.13,1.151,'#ada398')
 for(let x of [-.207,.207])b(chimney+x,peak+1.052,-1.325,.285,.186,.328,brick)
 // Shallow dormers fitted into the pitched roof. Preserve the ridge line.
 if([0,1,3,6,11].includes(j))for(let x of (j%2?[ -4.66,4.66 ]:[ -4.75,0,4.75 ])){
    const y=h+1.64
    b(x,y,3.259,2.143,2.097,2.347,wall)
    m.tri([x-1.074,y+1.027,4.431],[x+1.074,y+1.027,4.431],[x,y+1.761,4.431],wall)
    for(let sign of [-1,1]){
       let u=x+sign*1.212
       m.quad([x,y+1.78,.633],[x,y+1.78,4.64],[u,y+1.029,4.64],[u,y+1.029,.633],roof)
       m.rod([x,y+1.765,4.621],[u,y+1.027,4.621],.092,.08,ivory,4)
    }
    sill(x,y+.231,4.43,1.09,1.16,false)
 }
 assert(m.pos.length===m.col.length&&m.pos.every(Number.isFinite))
 return Buffer.from(Float32Array.from([...m.pos,...m.col]).buffer)
}
let changed=0
for(let at=0,id=0;at<old.length;id++){
 const len=old.readUInt32LE(at);at+=4
 let b=old.subarray(at,at+len);at+=len
 if((id>=24&&id<38)||(id>=50&&id<64)){
    b=home(b,id>=50?id-50:id-24,id>=50)
    changed++
 }
 const h=Buffer.alloc(4);h.writeUInt32LE(b.length);parts.push(h,b)
}
assert.equal(changed,28)
const result=Buffer.concat(parts)
write(file,result)
console.log(changed,'native house variants, kit',result.length,'bytes')
