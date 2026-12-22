// Geometry in the local wall frame. Sash coordinates are normalized, with
// an integral pane identifier for consistent curtains behind the glass.
export function pane(m,x,y,z,w,h){
 const id=Math.abs(Math.round(m.x*31+x*9+y*37+m.z*13))%251
 for(const [a,b] of [[0,0],[1,0],[1,1],[1,1],[0,1],[0,0]]){
  m.pos.push(...m.point(x+(a-.5)*w,y+(b-.5)*h,z))
  m.col.push(-8,id+.001+.998*a,b)
 }
}
// Hip and half hip. Stop the low garage ridge where it meets the main
// slope and continue its sides inside the main mass to close both valleys.
export function hipRoof(m,p,garage,trim){
 const [l,t,r,b,,mid,peak,slope]=p
 const run=(b-t)/2+.32,top=peak-slope*run
 const west=l-.32,east=garage?r+2.6:r+.32
 const a=[west+run,peak,mid],c=[garage?east:east-run,peak,mid]
 const q=[[west,top,mid-run],[west,top,mid+run],[east,top,mid+run],[east,top,mid-run]]
 const edge='#454443'
 function slate(v){
  for(let j=2;j<v.length;j++)m.tri(v[0],v[j-1],v[j],'#00ffff')
 }
 slate([a,q[0],q[1]])
 slate([a,q[1],q[2],c])
 if(!garage)slate([c,q[2],q[3]])
 slate([c,q[3],q[0],a])
 for(let j=0;j<4;j++){
  if(garage&&j===2)continue
  const b=q[j],e=q[(j+1)%4]
  m.rod(b,j<2?a:c,.112,.085,edge,5)
  m.rod(b,e,.074,.074,edge,6)
  m.rod([b[0],top-.127,b[2]],[e[0],top-.127,e[2]],.138,.138,trim,4)
  if(j!==2||!garage)m.rod(b,[b[0],-.52,b[2]],.05,.05,trim,6)
 }
 m.rod(a,c,.12,.12,edge,6)
}
// A shallow rack with individual framed, blue-black glass modules and
// cell bus bars. Only the arrays discernible on the reference roof planes.
export function panels(m,p,s,columns,rows){
 const [l,,r,,,mid,h,pitch]=p
 const step=1.69/Math.sqrt(1+pitch*pitch),w=1.035
 const coord=(x,z,y)=>[x,h+y-pitch*z,mid+s*z]
 function face(x,z,width,depth,y,c){
  const q=[[x,z],[x,z+depth],[x+width,z+depth],[x+width,z]].map(a=>coord(...a,y))
  if(s<0)q.reverse()
  m.quad(...q,c)
 }
 const a=(l+r-columns*w)*.5
 for(let i=0;i<columns;i++)for(let j=0;j<rows;j++){
  const x=a+i*w,d=.38+j*step
  face(x,d,w-.021,step-.018,.131,'#7f8683')
  face(x+.027,d+.027,w-.076,step-.073,.142,(i+j)%3?'#263244':'#303b49')
  face(x+.031,d+step*.5,w-.083,.014,.149,'#5a6366')
  for(let k=1;k<4;k++)face(x+k*w*.245,d+.023,.011,step-.07,.151,'#435368')
 }
 for(let z of [.42,.34+rows*step])m.rod(coord(a,z,.11),coord(a+columns*w,z,.11),.055,.055,'#252930',5)
}
