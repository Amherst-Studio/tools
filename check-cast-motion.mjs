// Independent inspection of the completed 30 Hz capture. No game launches.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import assert from 'node:assert/strict'

const id=process.argv[2]
assert(id&&/^[a-zA-Z0-9_-]+$/.test(id),'pass a completed cast film folder name')
const root='output/'+id+'/'
const output=root+'review/'
const log=readFileSync(root+'run.txt','utf8')
const sequence=Array.from(log.matchAll(/^AMHERST cast film frame=(\d+) count=(\d+) tap=(\w+) held=(\w+) (\w+)/mg),
    ([,at,length,tap,first,second])=>({at:+at,length:+length,tap,first,second}))
const count=Number(log.match(/^AMHERST cast film finished (\d+) frames 30 Hz fixed step/m)?.[1])
assert(count>0&&sequence.length>0,'missing completed film record')
const cuts=new Set()
let next=0,inspecting=false
for(const beat of sequence){
    assert.equal(beat.at,next,'break in input record')
    const cut=beat.tap!=='None'||beat.first==='W'&&inspecting
    if(beat.tap==='Tab')inspecting=!inspecting
    if(beat.tap==='F'||beat.first==='W')inspecting=false
    if(cut)for(let i=-1;i<=1;i++)cuts.add(beat.at+i)
    next+=beat.length
}
assert.equal(next,count,'input coverage')
const width=160,height=90,size=width*height
const raw=spawnSync('ffmpeg',['-nostdin','-v','error','-threads','2','-i',root+'cherry.mp4',
    '-filter_threads','1','-vf',`scale=${width}:${height}:flags=area,format=gray`,'-f','rawvideo','pipe:1'],
    {maxBuffer:size*(count+1)})
assert.equal(raw.status,0,raw.stderr?.toString())
assert.equal(raw.stdout.length,size*count,'decoded video size')
const luma=[],nearDuplicate=[],largeFlashes=[],changes=[]
const tileChanges=[]
const pixels=raw.stdout
for(let n=0;n<count;n++){
    let sum=0,diff=0,lo=255,hi=0
    // Keep the HUD out of the temporal measurements.
    let hits=0
    for(let y=11;y<66;y++)for(let x=12;x<148;x++){
        const p=n*size+y*width+x,value=pixels[p]
        sum+=value
        lo=Math.min(lo,value)
        hi=Math.max(hi,value)
        if(n)diff+=Math.abs(value-pixels[p-size])
        hits++
    }
    assert(hi-lo>15,'empty central image '+n)
    luma.push(sum/hits)
    if(n&&!cuts.has(n)){
        if(diff/hits<.02)nearDuplicate.push(n)
        changes.push({frame:n,delta:Math.abs(luma[n]-luma[n-1]),absolute:diff/hits})
        if(n===count-1||cuts.has(n+1))continue
        // 12 central regions. This also catches a foreground object that
        // appears for just one frame and is diluted by a whole-frame mean.
        for(let y=11;y<65;y+=18)for(let x=12;x<148;x+=34){
            let a=0,b=0
            for(let j=y;j<y+18;j++)for(let i=x;i<x+34;i++){
                const index=n*size+j*width+i
                a+=pixels[index]-pixels[index-size]
                b+=pixels[index+size]-pixels[index]
            }
            if(a*b<0)tileChanges.push({frame:n,x,y,delta:Math.min(Math.abs(a),Math.abs(b))/(18*34)})
        }
    }
}
for(let i=1;i<count-1;i++){
    if(cuts.has(i+1)||cuts.has(i))continue
    const before=luma[i]-luma[i-1],after=luma[i+1]-luma[i]
    if(Math.sign(before)===-Math.sign(after)&&Math.min(Math.abs(before),Math.abs(after))>12)
        largeFlashes.push({frame:i,luma:luma.slice(i-1,i+2)})
}
mkdirSync(output,{recursive:true})
const sheet=createCanvas(3*480,Math.ceil(sequence.length/3)*302)
const g=sheet.getContext('2d')
g.fillStyle='#142126'
g.fillRect(0,0,sheet.width,sheet.height)
g.fillStyle='#fff3e1'
g.font='16px sans-serif'
for(const [i,beat] of sequence.entries()){
    const frame=beat.at+Math.floor(.72*beat.length)
    const im=await loadImage(root+'frames/'+String(frame).padStart(4,'0')+'.jpg')
    const x=(i%3)*480,y=Math.floor(i/3)*302
    g.drawImage(im,x,y,480,270)
    const keys=[beat.tap,beat.first,beat.second].filter(x=>x!=='None').join(' + ')
    g.fillText(`${(frame/30).toFixed(2)} s    ${keys||'Hold'}`,x+15,y+292)
}
writeFileSync(output+'film.jpg',sheet.toBuffer('image/jpeg',93))
const intervals={}
for(const [label,start,end] of [
    ['orbit',22,110],['onFoot',237,285],['driving',303,414]
]){
    const subset=changes.filter(row=>row.frame>=start&&row.frame<=end)
    const areas=tileChanges.filter(row=>row.frame>=start&&row.frame<=end)
    intervals[label]={start,end,peakLuma:subset.slice().sort((a,b)=>b.delta-a.delta)[0],
        peakSpatial:subset.slice().sort((a,b)=>b.absolute-a.absolute)[0],
        peakAreaReversal:areas.slice().sort((a,b)=>b.delta-a.delta)[0]}
}
const report={frames:count,seconds:count/30,beats:sequence.length,nearDuplicate,largeFlashes,
    intervals,
    inspectTransientRegions:tileChanges.filter(row=>row.delta>32),
    peakLumaChange:changes.slice().sort((a,b)=>b.delta-a.delta)[0],
    peakSpatialChange:changes.slice().sort((a,b)=>b.absolute-a.absolute)[0],
    closeMatchesInMotion:nearDuplicate.filter(frame=>sequence.some(({at,length,first})=>
        frame>at+1&&frame<at+length&&['E','Q','W','S'].includes(first))),
    scope:'Central image only, outside input changes. Fixed step. Does not measure display pacing or rule out local flicker.'}
writeFileSync(output+'film.json',JSON.stringify(report,null,2)+'\n')
console.log(report)
assert(!largeFlashes.length,'check abrupt central brightness changes')
