// Compare two complete native-window trips by metres driven. Each trace
// starts from its own measured position. Idle frames at the end are kept.
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import assert from 'node:assert/strict'
const [prior='loop-pond',current='puffer-full']=process.argv.slice(2)
const branch=process.argv[6]==='library'
const extent=branch?3550:2700
const ticks=branch?[0,500,1000,1500,2000,2500,3000,extent]:[0,500,1000,1500,2000,2500,extent]
const path=s=>'output/'+s+'/'
const quantile=(items,p)=>items.slice().sort((a,b)=>a-b)[Math.ceil(p*items.length)-1]
const average=rows=>1000*rows.length/rows.reduce((v,r)=>v+r.wall,0)
const late=rows=>rows.filter(r=>r.wall>1000/30).length
const load=folder=>{
    const [header,...lines]=read(path(folder)+'trip.csv','utf8').trim().split(/\r?\n/)
    const columns=header.split(','),rows=[],bins=Array.from({length:extent/50},()=>[])
    let s=0
    for(const line of lines){
        const fields=line.split(',').map(Number)
        const r=Object.fromEntries(columns.map((k,i)=>[k,fields[i]]))
        assert(r.focused&&r.wall>0)
        if(rows.length)s+=Math.hypot(r.east-rows.at(-1).east,r.south-rows.at(-1).south)
        r.s=s
        rows.push(r)
        bins[Math.floor(s/50)].push(r.wall)
    }
    assert(s>extent-30&&s<extent&&bins.every(a=>a.length>10))
    const uploads=rows.filter(r=>(r.stream_events&2)!==0)
    const end=rows.filter(r=>r.s>=s-33)
    return {rows,s,end,uploads,bins:bins.map(a=>quantile(a,.95)),rate:average(rows).toFixed(1),
        marks:late(rows),p95:quantile(uploads.map(r=>r.stream),.95).toFixed(2)}
}
const a=load(prior),b=load(current)
const canvas=createCanvas(1596,1188),g=canvas.getContext('2d')
const ink='#102c28',muted='#506360',soft='#d8e0d9',paper='#faf9f4',green='#006b5c',red='#af4927'
const txt=(label,x,y,size,col=ink,bold=false,align='left')=>{
    g.textAlign=align;g.fillStyle=col;g.font=(bold?'bold ':'')+size+'px Helvetica Neue, sans-serif'
    g.fillText(label,x,y)
}
const rect=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h)}
const line=(x,y,u,v,c,w=1)=>{g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.strokeStyle=c;g.lineWidth=w;g.stroke()}
const dot=(x,y,r,c)=>{g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.fillStyle=c;g.fill()}
rect(0,0,1596,1188,paper)
txt('AMHERST    /    DRIVING TEST',64,56,21,green,true)
txt('M1 Pro    •    1920 × 1080    •    HUD on',1534,56,23,muted,false,'right')
txt(branch?'Cherry Lane to North Amherst Library':'Cherry Lane to Puffer’s Pond',62,127,56,ink,true)
const image=await loadImage(path(current)+'arrival.png')
g.drawImage(image,64,166,520,293)
for(const [y,label] of [[249,'Average frame rate'],[294,'Frames above 33.3 ms'],[339,'Longest frame'],[384,'Last 33 m'],[429,'Streaming on upload frames, 95th percentile']])
    txt(label,627,y,24,ink)
for(const [r,color,title,x] of [[a,red,process.argv[4]||'Earlier build',1281],[b,green,process.argv[5]||'Puffer build',1526]]){
    txt(title,x,198,25,color,true,'right')
    for(const [i,s] of [r.rate+' fps',r.marks+' / '+r.rows.length,Math.max(...r.rows.map(x=>x.wall)).toFixed(1)+' ms',average(r.end).toFixed(1)+' fps',r.p95+' ms'].entries())
        txt(s,x,249+45*i,25,color,true,'right')
}
for(const y of [217,262,307,352,397,445])line(638,y,1532,y,soft)
const X=s=>126+1390*s/extent
function graph(top,max,step,title,height){
    txt(title,64,top-32,28,ink,true)
    const Y=m=>top+height-height*m/max
    for(let t=0;t<=max;t+=step){
        line(X(0),Y(t),X(extent),Y(t),soft,1.5)
        txt(t+' ms',105,Y(t)+7,20,muted,false,'right')
    }
    for(const d of ticks){
        line(X(d),top,X(d),top+height,soft)
        txt(d===0?'Home':d===extent?(branch?'Library':'Pond'):d+' m',X(d),top+height+31,20,muted,false,'center')
    }
    return Y
}
const tMax=Math.max(...a.bins,...b.bins)
const Y=graph(553,Math.ceil(Math.max(40,tMax)/10)*10,10,'Frame time by distance   /   95th percentile in each 50 m stretch',181)
g.setLineDash([8,6]);line(X(0),Y(1000/30),X(extent),Y(1000/30),muted,1.8);g.setLineDash([])
txt('30 fps target',X(55),Y(1000/30)-9,19,muted,true)
for(const [trace,c] of [[a,red],[b,green]]){
    for(const [i,v] of trace.bins.entries()){
        let x=X(i*50+25)
        if(i>0)line(X(i*50-25),Y(trace.bins[i-1]),x,Y(v),c,3.2)
        dot(x,Y(v),3.6,c)
    }
}
const U=graph(856,Math.ceil(Math.max(...a.uploads.concat(b.uploads).map(r=>r.stream))/5)*5,5,'Time spent streaming and looking up roads during tile uploads',158)
for(const [r,c,dx] of [[a,red,-3],[b,green,3]])for(const v of r.uploads)dot(X(v.s)+dx,U(v.stream),4.3,c+'b8')
txt('Each dot is one frame that added a tile. The lower chart measures CPU work within the frame.',64,1109,23,muted)
txt('The 95th percentile can hide rare pauses. The table includes the single longest frame from each run.',64,1149,23,muted)
write(path(current)+'profile.png',canvas.toBuffer('image/png'))
