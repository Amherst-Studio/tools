// Original shallow slotted casting. Raise each corner from its own terrain
// sample, including on the crowned part of the road. Skirts seal the rim.
import {height} from './graded-height.mjs'
export function grate(m,x,z,yaw,overGutter=false){
 const u=Math.cos(yaw),v=Math.sin(yaw),base=overGutter?.028:.007
 m.frame()
 function pt(a,b,h){
    const p=x+a*u-b*v,q=z+a*v+b*u
    return [p,height(p,q)+base+h,q]
 }
 function patch(a,b,l,r,y,c){
    m.quad(pt(a,l,y),pt(a,r,y),pt(b,r,y),pt(b,l,y),c)
 }
 const w=.4,d=.247
 for(const side of [-1,1]){
    for(const k of [0,1]){
       let a=k?d:w,b=k?w:d
       const end=(i,y)=>k?pt(i*side*b,side*a,y):pt(side*a,-i*side*b,y)
       m.quad(end(1,-.07),end(-1,-.07),end(-1,.007),end(1,.007),'#39352f')
    }
    const l=side<0?-w:w-.055,r=l+.055
    patch(l,r,-d,d,.007,'#504a40')
    const a=side<0?-d:d-.042
    patch(-w+.055,w-.055,a,a+.042,.007,'#625648')
    patch(-w+.055,w-.055,a+.018,a+.025,.008,'#7c705e')
    for(let b of [-.146,.146]){
       patch(l+.016,r-.016,b-.013,b+.013,.01,'#302f2b')
    }
 }
 for(let i=-6;i<=6;i++){
    const a=i*.053
    patch(a-.011,a+.011,-.205,.205,.008,i%3?'#5e584b':'#544f44')
    patch(a-.011,a-.005,-.205,.205,.009,'#827868')
 }
 for(let a of [-.093,.093])patch(-.345,.345,a-.012,a+.012,.005,'#49423b')
 // Recess split in four along the crown.
 for(let a of [-.345,0])for(let b of [-.205,0])patch(a,a+.345,b,b+.205,0,'#1e1f1d')
}
