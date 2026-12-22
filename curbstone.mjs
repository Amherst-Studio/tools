// Surface slot 19 wraps the stone from the street face to the rear edge.
// Each unit has a different stain, chip pattern, mineral grain and joint.
export function stone(m,p,q,r,s,unit,lo,hi,reverse=false,from=0,to=1){
 const row=(unit>>1)&3,col=unit&1
 const pt=(v,t,f)=>[v,(col+.004+.992*t)/2,(row+.008+.984*f)/4]
 const a=pt(p,from,lo),b=pt(q,to,lo),c=pt(r,to,hi),d=pt(s,from,hi)
 for(const [v,u,w] of (reverse?[d,c,b,b,a,d]:[a,b,c,c,d,a])){
    m.pos.push(...v);m.col.push(-14,u,w)
 }
}
