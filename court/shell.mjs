// 497 East Pleasant, TOA09 3531 only. Follow the actual outline and seven
// measured planes. Clay siding and matching trim follow the 2007 approval.
// Board exposure, metalwork, drainage details and offsets are inferred.
import {property3531} from './roof.mjs'
const trim='#bfae98',clay='#b5a38d',shade='#998975',metal='#afa18d'
const boards=['#b4a28c','#b5a38d','#b8a690','#b3a18b','#b6a48e']
const beige=['#d0bfa6','#d1c0a7','#d4c3aa','#cfbea5','#d2c1a8']
// Extract single-use boundary edges from the measured top. Interior
// sections stay with the roof and never sprout walls down to the ground.
function perimeter(faces){
 const border=new Map()
 for(const {tag,local,plane} of faces)if(tag==='roof'){
   for(let i=0;i<3;i++){
     const a=local[i],b=local[(i+1)%3]
     const k=[a[0]+','+a[2],b[0]+','+b[2]].sort().join('/')
     if(!border.delete(k))border.set(k,{a,b,plane})
   }
 }
 // Join the short collinear strips so the siding reads continuously.
 const start=t=>t[0]+','+t[2]
 const list=[...border.values()],byStart=new Map(list.map(e=>[start(e.a),e]))
 let e=list.find(t=>t.a[0]===-8.4276&&t.a[2]===-13.5108)
 const runs=[]
 for(let i=0;i<list.length;i++){
   const last=runs.at(-1),axis=e.a[0]===e.b[0]?2:0
   if(last&&axis===last.axis&&last.plane===e.plane)last.b=e.b
   else runs.push({...e,axis})
   e=byStart.get(start(e.b))
 }
 return runs
}
export function shell(m,record,detail=true){
 const roof=property3531(record)
 roof.appendRoof(m)
 const runs=perimeter(roof.faces)
 const [X,Y,Z]=record.anchor
 m.frame(X,Y,Z,record.yaw)
 for(const [idx,{a,b,plane}]of runs.entries()){
   const length=Math.hypot(b[0]-a[0],b[2]-a[2])
   const u=(b[0]-a[0])/length,v=(b[2]-a[2])/length
   const at=(s,h,w)=>[a[0]+s*u-v*w,h,a[2]+s*v+u*w]
   const top=s=>a[1]+(b[1]-a[1])*s/length
   function strip(s,t,h,k,w,d,color){
     m.quad(at(s,h,w),at(t,h,w),at(t,k,d),at(s,k,d),color)
   }
   // Limit the lighter Country Beige from the 2007 approval to the three
   // projected lower entrance walls. Sixteen courses end at 2.595 metres.
   const entry=!u&&(Math.abs(a[0]-.4786)<.001||Math.abs(a[0]-4.242825)<.001)
   const base=.275
   strip(0,length,-1.1,base,.006,.006,'#8b8278')
   if(entry&&!detail){
     strip(0,length,base,2.595,0,0,beige[1])
     strip(0,length,2.595,5.04,0,0,clay)
   }else strip(0,length,base,5.04,0,0,detail?shade:clay)
   if(!detail)continue
   // Each clapboard has a bevel and a shaded lower edge. Trim the last
   // board exactly against the sloping soffit, including triangular ends.
   const ceiling=s=>top(s)-.131
   for(let j=0; ;j++){
     const h=base+j*.145,k=h+.145
     const left=ceiling(0),right=ceiling(length)
     if(Math.max(left,right)<=h+.00001)break
     const crop=level=>Math.max(0,Math.min(length,length*(level-left)/(right-left)))
     const pos=(s,y)=>at(s,y,.024-.014*(y-h)/.145)
     const l=left<=h?crop(h):0,r=right<=h?crop(h):length
     const row=[pos(l,h),pos(r,h)]
     if(right>h)row.push(pos(length,Math.min(k,right)))
     if(Math.min(left,right)<k&&Math.max(left,right)>k)row.push(pos(crop(k),k))
     if(left>h)row.push(pos(0,Math.min(k,left)))
     const palette=entry&&j<16?beige:boards
     for(let i=1;i+1<row.length;i++)m.tri(row[0],row[i],row[i+1],palette[(j*7+Math.floor((j+5)/6))%5])
     strip(l,r,h,h,.01,.024,shade)
   }
   const prev=runs[(idx+runs.length-1)%runs.length],next=runs[(idx+1)%runs.length]
   for(let end=0;end<=1;end++){
     const other=end?next:prev
     if(other.axis===(u?0:2))continue
     const w=Math.min(.1,length*.47),lo=end?length-w:0,hi=end?length:w
     const high=Math.min(top(lo),top(hi))-.122
     const middle=at((lo+hi)/2,(high+base)/2,.022)
     m.box(...middle,u?w:.048,high-base,u?.048:w,trim)
   }
   // A shallow folded metal edge projects 10 cm from the recorded rim.
   // Both trim and the soffit follow the measured rake on sloped ends.
   const e=(s,w,d)=>at(s,top(s)-d,w)
   m.quad(e(0,0,0),e(length,0,0),e(length,.10,.008),e(0,.10,.008),'#65594d')
   m.quad(e(0,.10,.14),e(length,.10,.14),e(length,.10,.008),e(0,.10,.008),trim)
   m.quad(e(0,.10,.14),e(length,.10,.14),e(length,0,.14),e(0,0,.14),'#ad9e88')
   if(plane.slope*v<=0)continue
   // Drain only low eaves, including the three eastern projections.
   const edge=(w,d,q,r,color)=>m.quad(e(0,w,d),e(length,w,d),e(length,q,r),e(0,q,r),color)
   edge(.092,.038,.211,.038,'#6b6257')
   edge(.211,.038,.186,.123,metal)
   edge(.186,.123,.10,.123,shade)
   edge(.211,.038,.212,.02,trim)
   for(const s of [0,length])m.quad(e(s,.096,.038),e(s,.211,.038),e(s,.186,.123),e(s,.096,.123),metal)
   // A roof break on the same wall is not an outside corner. One
   // outlet per projecting bay keeps both adjacent canopies clear.
   if(length<2.1||prev.axis===(u?0:2))continue
   const s=.10,drop=top(s)
   const pipe=[[.153,drop-.116],[.153,drop-.22],[.087,drop-.34],[.087,.31],[.165,.19],[.235,.16]]
   for(let j=1;j<pipe.length;j++){
     const point=([d,h])=>at(s,h,d)
     m.rod(point(pipe[j-1]),point(pipe[j]),.042,.042,metal,8)
   }
   for(const y of [.53,2.6,drop-.52])m.rod(at(s,y,.087),at(s,y+.034,.087),.046,.046,shade,8)
 }
 m.frame()
}
