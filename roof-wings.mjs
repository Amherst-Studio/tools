// Compound cuts from the 2015 laser sections. Original footprint winding
// and edge numbers are retained. y is relative to the local 95 m datum.
// Each outer side in 'rebuild' is split at a roof step. 'sides' selects
// replacement panels by their index around each clipped polygon.
export function wings(x,p,y){
 const span=(i,j,q)=>p[i].map((a,k)=>a+(p[j][k]-a)*q)
 const atX=(i,j,u)=>span(i,j,(u-p[i][0])/(p[j][0]-p[i][0]))
 if(x===-319.7){
   const a=span(3,4,.582),b=a.map((v,i)=>v+p[2][i]-p[3][i])
   return {rebuild:[2,3],planes:[
     {y,p:[p[0],p[1],p[2],b,a,p[4],p[5]],sides:[[2,3.7],[3,3.7],[4]]},
     {y:3.73,p:[p[2],p[3],a,b],sides:[[0],[1]]}
   ]}
 }
 if(x===-442){
   const a=atX(5,6,-441.5),b=atX(13,0,-441.5),c=atX(7,8,-433.48),d=atX(11,12,-433.48)
   return {rebuild:[5,6,7,10,11,12,13],planes:[
     {y,p:[c,p[8],p[9],p[10],p[11],d],sides:[[0],[3],[4],[5,6.83]]},
     {y:6.86,p:[a,p[6],p[7],c,d,p[12],p[13],b],sides:[[0],[1],[2],[4],[5],[6],[7,4.26]]},
     {y:4.28,p:[b,...p.slice(0,6),a],sides:[[0],[6]]}
   ]}
 }
 if(x===-459.5){
   const a=[-449.58,p[1][1]]
   return {rebuild:[0],fronts:{18:1},planes:[
     {y,p:[...p.slice(1),a],sides:[[17,8.23],[18,8.23]]},
     {y:8.26,p:[p[18],p[0],p[1],a],sides:[[1]]}
   ]}
 }
}
