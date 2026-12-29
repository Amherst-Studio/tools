import {at,ladders,entries} from './triangle-plan.mjs'
const step=([x,z],[u,v],d)=>[x+u*d,z+v*d]
const project=([x,z],[u,v])=>x*u+z*v
const delta=(a,b)=>step(a,b,-1)
function frame(a,b){
 const l=Math.hypot(...delta(b,a)),d=delta(b,a).map(t=>t/l)
 return [l,d,[-d[1],d[0]]]
}
export function trianglePaint(stripe,graphic){
 for(const [id,a,b,w,n] of ladders){
    const [l,d,s]=frame(a,b)
    // North arm of East Pleasant. Set the two rail ends back from
    // the angled curb and refuge independently.
    const skew=id===6744493020
    for(const sign of [-1,1]){
       const [lo,hi]=skew?(sign<0?[-.32,-.68]:[.09,.35]):[0,0]
       stripe(step(step(a,s,sign*w/2),d,lo),
              step(step(b,s,sign*w/2),d,hi),.154)
    }
    for(let j=0;j<n;j++){
       const p=step(a,d,skew ? .40+j*(l-1.27)/(n-1) : .34+j*(l-.68)/(n-1))
       const half=w/2-(skew ? .077 : 0)
       stripe(step(p,s,-half),step(p,s,half),n>4?.32:.425)
    }
 }
 function line(path,c=0,w=.115){
    const p=path.map(at)
    for(let i=1;i<p.length;i++)stripe(p[i-1],p[i],w,c)
 }
 // Diagonally hatched shoulders on the approach from UMass, splitter
 // noses, bypass lane returns and two-way yellow separation at the tails.
 // Return around the north curb, clear of both pedestrian ladders.
 line([[450,308],[455,309],[482,308],[511,299],[529,285],[535,278],[548,289]])
 line([[450,308],[490,366],[518,364],[542,353],[563,320],[548,289]])
 for(const [a,b] of [[[467,308.56],[514,364]],[[490,305.52],[536,355]],[[513,297.44],[552,337.29]],[[531,282.67],[556,305.53]]])line([a,b])
 line([[593,322],[566,387],[601,394],[637,401],[631,339]],1)
 line([[642,294],[657,214],[667,96],[664,-26],[669,-44]],1)
 line([[601,272],[612,144],[635,28],[656,-33],[662,-44]],1)
 line([[208,184],[228,204],[260,240],[351,342],[381,359]],1)
 line([[204,187],[215,207],[230,235],[274,294],[360,387]],1)
 line([[387,417],[420,461],[442,431],[456,411],[416,390]],1)
 line([[506,794],[503,729],[569,741],[547,792]],1)
 line([[498,831],[496,911],[502,955],[513,1029],[530,1116],[532,1212],[530,1262]],1)
 line([[539,837],[543,899],[558,973],[558,1038],[537,1126],[537,1213],[535,1262]],1)
 for(let y=1066;y<1126;y+=29)line([[523+(y-1066)*.18,y],[557,y-32]],1)
 line([[662,716],[713,668],[741,717]],1)
 line([[728,772],[789,812],[844,869],[900,915]],1)
 line([[767,769],[804,808],[864,880],[903,911]],1)
 line([[587,831],[581,874],[586,922],[614,888],[637,861]])
 line([[671,837],[724,811],[688,782]])
 line([[604,1007],[613,952],[637,921],[668,891]])
 // White edge dashes stop short of each pedestrian landing.
 for(const [[ax,az],[bx,bz]] of [[[145,196],[302,382]],[[582,54],[571,220]],[[702,118],[687,274]],[[466,846],[478,1111]],[[836,764],[934,871]]]){
   const a=at([ax,az]),b=at([bx,bz]),[l,d]=frame(a,b)
   for(let i=0;i<l-.75;i+=2.63)stripe(step(a,d,i),step(a,d,i+.72),.105)
 }
 // Three triangles on the bypass face traffic coming up from town.
 for(const [id,a,b] of entries){
   const [l,d,f]=frame(a,b),n=id===696?3:6
   for(let j=0;j<n;j++){
      const p=step(a,d,(j+.5)*l/n)
      graphic([step(p,d,-.205),step(p,d,.205),step(p,f,.579)],0)
   }
 }
}
export const yieldRows=entries.map(([id,a,b,p],i)=>{
 // right(f) must point from the left end of the row to its right end.
 const [l,d,back]=frame(a,b),f=back.map(v=>-v),center=step(a,d,l/2)
 const vec=delta(p,center)
 const second=id===2798?at([544,758]):id===696?at([676,797]):[]
 return [...center,...f,l/2,2,0,0,id,-11-i,project(vec,f),0,project(vec,d),...second]
})
