// Coarse vertex welding can choose the opposite side's normal on thin sheets.
// HDRP's double-sided shading mirrors that normal again on back faces. Match
// each reduced triangle's winding to its average authored normal once, offline.
export function alignWinding(v,i){
 let reversed=0
 for(let j=0;j<i.length;j+=3){
   const p=i[j]*8,q=i[j+1]*8,r=i[j+2]*8
   const ax=v[q]-v[p],ay=v[q+1]-v[p+1],az=v[q+2]-v[p+2]
   const bx=v[r]-v[p],by=v[r+1]-v[p+1],bz=v[r+2]-v[p+2]
   const nx=v[p+3]+v[q+3]+v[r+3],ny=v[p+4]+v[q+4]+v[r+4],nz=v[p+5]+v[q+5]+v[r+5]
   if((ay*bz-az*by)*nx+(az*bx-ax*bz)*ny+(ax*by-ay*bx)*nz<0){
     const a=i[j+1];i[j+1]=i[j+2];i[j+2]=a;reversed++
   }
 }
 return reversed
}
