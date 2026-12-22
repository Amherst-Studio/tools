import {center,edge,spaces} from './main-plan.mjs'
// Keep the source crossing nodes and their graph semantics. These four
// approaches have individual paint observed on the 2025 spring flight.
export const surveyed=new Set([12845197461,12845197462,12845197450,12845197449])
export function mainPaint(stripe,graphic){
 const band=(x,u,off,width,color=0)=>{
    function pt(a,w){return [a,center(a)+off(a)+w]}
    const n=Math.ceil((u-x)/1.2)
    for(let j=1;j<=n;j++){
       const a=x+(u-x)*(j-1)/n,b=x+(u-x)*j/n
       graphic([pt(a,-width/2),pt(b,-width/2),pt(b,width/2),pt(a,width/2)],color)
    }
 }
 for(const s of [-1,1]){
   for(const [a,b] of [[-381.94,-259.33],[-256.41,-164.04]])
     band(a,b,()=>s*.125,.107,1)
 }
 // A single separator for through/right and left. Its taper ends before
 // Boltwood, where the right hand parking lane continues downhill.
 band(-382,-354.9,x=>-3.21-(x+382)*.0033,.137)
 band(-322.24,-284.12,x=>edge(x,-1)-center(x)+2.46,.102)
 band(-318.1,-301.01,x=>edge(x,1)-center(x)-2.32,.111)
 // Main just east of the hall has two distinct rows of stalls and
 // several missing spaces. Do not draw a rural shoulder through them.
 for(const r of new Set(spaces.map(b=>b.row))){
    const row=spaces.filter(s=>s.row===r)
    for(let i=0;i<=row.length;i++){
      let space=row[i]||row[i-1]
      const s=space.side,x=i===0?space.x-2.85:i===row.length?space.x+2.84:(space.x+row[i-1].x)/2
      const k=i===0||i===row.length
      const p=(a,b)=>[x+a,edge(x+a,s)-s*(space.width-b)]
      stripe(p(0,0),p(0,k?space.width-.14:1.15),.112)
      stripe(p(i===0?0:-.51,0),p(i===row.length?0:.51,0),.109)
      if(k&&s===1&&(x< -303||x> -243&&x< -222))stripe(p(0,0),p(i===0?-1.14:1.14,space.width-.14),.103)
    }
 }
 // The two earlier paired parking marks at the west bulb meet a
 // triangular exclusion directly in front of the curb return.
 stripe([-378.01,1586.19],[-374.82,1586.09],.113)
 stripe([-374.82,1586.09],[-374.93,1584.5],.108)
 stripe([-378.01,1586.19],[-375.02,1584.5],.108)
 // Turn arrow with a swept elbow and pointed wings. Westbound, left
 // is south. Keep both arrows inside the pocket alongside the stop bar.
 function left(x){
    const p=(a,b)=>[x+a,center(x+a)-1.573+b]
    let last=p(2.18,-.195),r=.59
    for(let j=0;j<=10;j++){
       const t=j*Math.PI/20
       let q=p(-.54-r*Math.sin(t),-.195+r*(1-Math.cos(t)))
       stripe(last,q,.22);last=q
    }
    graphic([p(-1.83,.27),p(-1.13,1.15),p(-.43,.27)],0)
 }
 left(-374.15);left(-359.1)
 const rails=(a,b,c,d,bars)=>{
   for(const [l,r]of [[a,b],[c,d]]){
      const p=t=>l.map((v,i)=>v+(r[i]-v)*t)
      for(let i=0;i<bars;i++)stripe(p((i+.12)/bars),p((i+.85)/bars),bars===1?.208:.258)
   }
 }
 // Paired bars on the side streets. On Main there are short strips
 // along both sides of the crossing, parallel to the pedestrian path.
 rails([-277.48,1572.94],[-269.33,1571.02],[-277.95,1570.82],[-270.63,1568.92],1)
 rails([-158.37,1581.95],[-150.74,1581.47],[-158.28,1584.24],[-150.62,1583.76],1)
 for(let [x1,v1,v2,x2,u1,u2]of [[-259.14,1574.66,1585.24,-256.68,1574.52,1584.67],
      [-163.72,1571.1,1580.24,-161.49,1571.17,1580.14]]){
    rails([x1,v1],[x1+.16,v2],[x2,u1],[x2+.16,u2],7)
    const z=center(x1)
    for(let j=0;j<4;j++){
       const h=z+.66+j*.72
       graphic([[x1-1.84,h],[x1-2.61,h-.224],[x1-2.61,h+.224]],0)
    }
 }
}
