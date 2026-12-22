// Read-only diagnostics. Boxes are inside the original 1920x1080 apertures,
// excluding metal trim and the occluded film door behind the walking avatar.
import {createCanvas,loadImage} from '@napi-rs/canvas'
const cases=[
 ['school/wild-doors','yellow door',844,490,48,53],
 ['school/wild-doors','blue transom',920,419,71,35],
 ['classroom/classroom-entry','green side',396,500,89,94],
 ['classroom/classroom-entry','classroom control',601,450,148,130],
 ['film/wild-door','yellow door',585,303,166,180],
 ['film/wild-door','green transom',1134,39,262,149],
]
const ctx=createCanvas(1920,1080).getContext('2d')
let prior=''
async function stats(prefix){
 const rows=[]
 for (const [shot,label,x,y,w,h] of cases) {
   const path=prefix+'-'+shot+'.png'
   if(path!==prior){
     const img=await loadImage(path)
     if(img.width!==1920||img.height!==1080)throw Error('Need 1920x1080 '+path)
     ctx.drawImage(img,0,0)
     prior=path
   }
   const rgb=ctx.getImageData(x,y,w,h).data
   const samples=Array.from({length:w*h},(_,i)=>.2126*rgb[4*i]+.7152*rgb[4*i+1]+.0722*rgb[4*i+2])
   const q=(a,p)=>a[Math.floor(p*a.length)]
   const sorted=[...samples].sort((a,b)=>a-b)
   const spreads=Array.from({length:h},(_,i)=>{
     const ys=samples.slice(i*w,(i+1)*w).sort((a,b)=>a-b)
     return q(ys,.95)-q(ys,.05)
   }).sort((a,b)=>a-b)
   rows.push([shot.split('/')[0],label,q(sorted,.5),q(spreads,.9),samples])
 }
 return rows
}
const [base='output/wildwood-final',candidate]=process.argv.slice(2)
const a=await stats(base),b=candidate&&await stats(candidate)
console.log('view,region,median_Y_before,row_spread_before'+(b?',median_Y_after,row_spread_after,abs_delta_Y':''))
for(const [i,[mode,label,y,s,samples]]of a.entries()){
 const values=[y,s]
 if(b)values.push(b[i][2],b[i][3],samples.reduce((sum,n,k)=>sum+Math.abs(n-b[i][4][k]),0)/samples.length)
 console.log([mode,label,...values.map(x=>x.toFixed(2))].join(','))
}
