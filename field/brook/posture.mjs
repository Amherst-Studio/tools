// From repo root: /opt/homebrew/bin/node <this file> <stairs directory> <app suffix>
// --control checks only the previous signed run. Read only, no rendering or launch.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFileSync as read} from 'node:fs'
import {createCanvas,loadImage} from '@napi-rs/canvas'
const [where,app='LindenBrookside',mode]=process.argv.slice(2)
assert(mode===undefined||mode==='--idle','Only --idle diagnostic mode supported')
assert(where,'Supply --control or a native output directory')
const base='output/linden-release-stairs', guard='scripts/field/hawthorn/walk/verify.py'
const plants='.source-versions/linden-pond-01/Unity/Assets/Resources/LoopPlants.json'
const text=file=>read(file,'utf8'),hash=file=>createHash('sha256').update(read(file)).digest('hex')
assert.equal(hash(guard),'41d95018454883de558951fd2626a9111faf7ff4c4d697cefd8b6393ba35521d')
assert.equal(hash(plants),'85b3c1a4089d4fecab655d7354901925669a97961d8816ba5219165e11ac338c')
assert.equal(hash(base+'/hawthorn-walk.csv'),'982fafec35ac3fbd9c46ea86a6e29aee437f11531e068c440fe3e5feb08a11f3')
const probes=JSON.parse(text(plants)).lots.stairs.find(x=>x.id===7741).probes.slice().reverse()
const up=['sole-010','rear-014','sole-020','rear-031','sole-036','sole-037','rear-043']
const down=['rear-078','sole-085','sole-093','rear-099']
const rest=['rear-000','rear-056','rear-112']
const png=(dir,label)=>dir+'/hawthorn-'+label+'.png'
function trace(dir,key){
    execFileSync('python3',['-IB',guard,dir],{stdio:'pipe'})
    const log=text(dir+'/game.log'), run=text(dir+'/run.txt')
    assert(log.includes('/Amherst '+key+'.app/Contents/Resources/Data/Managed'),key)
    assert.match(run,/^AMHERST device .* Metal 1920x1080 offscreen=True .*ValleyHDRP/m)
    assert.doesNotMatch(log,/Exception:|^ERROR: Shader|Shader error:|AMHERST failed|AMHERST FilteredPaint fallback/m)
    const mark=log.split('\n').filter(x=>x.startsWith('AMHERST Hawthorn walk passed '))
    assert.equal(mark.length,1)
    assert(run.includes(mark[0]))
    assert.match(mark[0],/samples=334 shots=17 .*framing=0 contactFlags=0 soleShots=6$/)
    const [hdr,...raw]=text(dir+'/hawthorn-walk.csv').trim().split(/\r?\n/)
    const cols=hdr.split(','),rows=raw.map(row=>{
        const v=row.split(',')
        assert.equal(v.length,cols.length)
        return Object.fromEntries(cols.map((c,i)=>[c,v[i]]))
    })
    assert.equal(rows.length,334)
    const all=rows.map(x=>x.shot).filter(Boolean)
    all.push(...[10,20,36,37,85,93].map(n=>'sole-'+String(n).padStart(3,'0')))
    assert.equal(all.length,23)
    assert.equal(new Set(all.map(x=>hash(png(dir,x)))).size,23)
    const support=rows.map(r=>Math.min(+r.heelToeL,+r.heelToeR))
    assert(support.every(y=>y>=-.025&&y<=.1),'Check sole flags')
    const rear=rows.filter(r=>r.route==='rear')
    assert.equal(rear.length,113)
    const stations=[14,18,22,26,31,35,39,43,47,55]
    let peakPlan=0,peakHeight=0
    for(const [i,station] of stations.entries()){
        const [east,south,y]=probes[i+1]
        for(const k of [station,112-station]){
            const q=rear[k],offset=Math.hypot(q.east-east,q.south-south)
            assert(offset<(i<9?.026:.055),'7741 XZ station '+k)
            assert(Math.abs(q.feet-y)<.002,'7741 Y station '+k)
            peakHeight=Math.max(peakHeight,Math.abs(q.feet-y))
            peakPlan=Math.max(peakPlan,offset)
        }
    }
    console.log(key,'334 samples, 20 center passes, 23 captures, support mm',
        [Math.min(...support),Math.max(...support)].map(y=>Math.round(y*1e5)/100),
        'maximum XZ/Y probe offsets mm',+(peakPlan*1000).toFixed(2),+(peakHeight*1000).toFixed(3))
    return {cols,rows}
}
// CSV head is a projected root plus 1.92 m, not the head joint. Inspect
// the actual brow in a fixed 100 x 150 window instead. The sudden darkening
// just below the forehead identifies its row on both sides of the nose.
const ctx=createCanvas(100,150).getContext('2d')
async function inspect(dir,name){
    const source=await loadImage(png(dir,name))
    assert(source.width===1920&&source.height===1080,name)
    ctx.drawImage(source,910,320,100,150,0,0,100,150)
    const d=ctx.getImageData(0,0,100,150).data
    const ptr=(x,y)=>4*((y-320)*100+x-910)
    const warm=(x,y)=>{const k=ptr(x,y);return d[k]>d[k+1]+12&&d[k]>d[k+2]+18}
    if(!down.includes(name)&&name!=='rear-112'){
        // At the uphill angles record the upper edge of the visible nape
        // and report photo changes, without calling it a joint measurement.
        let nape
        for(let y=370;y<=447;y++){
            let n=0;for(let x=950;x<=970;x++)n+=Number(warm(x,y))
            if(n>=13){nape=y;break}
        }
        assert(nape,name+' nape missing')
        return {d,nape}
    }
    const low=name==='rear-112'?355:380
    let center=0,count=0
    for(let y=low;y<low+41;y++)for(let x=910;x<1010;x++)if(warm(x,y)){center+=x;count++}
    center=Math.round(center/count)
    assert(count>850&&Math.abs(center-960)<=13,name+' face crop')
    const luma=(x,y)=>{const k=ptr(x,y);return (d[k]+d[k+1]+d[k+2])/3}
    function brow(side){
        let best=-Infinity,row=0
        for(let y=low+4;y<=low+44;y++){
            let contrast=0
            for(let i=6;i<=17;i++)for(let j=1;j<=3;j++){
                const x=center+side*i
                contrast+=luma(x,y-j)-luma(x,y+j)
            }
            if(contrast>best){best=contrast;row=y}
        }
        assert(best/36>16,name+' brow contrast too low')
        return row
    }
    const a=brow(-1),b=brow(1)
    assert(Math.abs(a-b)<=4,name+' brows disagree')
    return {d,brow:(a+b)/2}
}
const old=trace(base,'Linden')
if(where!=='--control'){
    const current=trace(where,app)
    assert.deepEqual(old.cols,current.cols)
    // The default compares all 22 fields. For diagnostic use only, --idle
    // also reports microscopic startup differences caused by initial pose phase
    // before the identical walk clip takes over. In two independent controls
    // only the first four front and seven rear ticks varied, by <=0.1 mm.
    // No path, grade, velocity, key, camera, or head proxy tolerance.
    const jitter=[]
    for(const [k,row] of old.rows.entries())for(const c of old.cols){
        const value=current.rows[k][c]
        if(value===row[c])continue
        const initial=+row.tick<(row.route==='front'?4:7)
        if(mode==='--idle'&&initial&&['heelToeL','heelToeR','shoe'].includes(c)){
            const shoe=c==='shoe'
            const amount=(value-row[c])*(shoe?1080:1000)
            assert(Math.abs(amount)<=(shoe?.10:.25)+1e-7,'Unexpected startup delta '+row.route+' '+row.tick+' '+c)
            jitter.push([row.route,row.tick,c,+amount.toFixed(4),shoe?'px':'mm'].join(' '))
            continue
        }
        assert.equal(value,row[c],row.route+' '+row.tick+' '+c)
    }
    if(jitter.length)console.log('Startup pose differences only, all other fields exact:',jitter.join(', '))
    else console.log('Exact matches in all',old.cols.length,'fields at 334 ticks.')
}
function error(a,b){
    let sum=0
    for(let i=0;i<a.length;i+=4)sum+=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])
    return sum/(3*a.length/4)
}
const ascent=[],fall=[],ends=[]
for(const name of [...up,...down,...rest]){
    const a=await inspect(base,name),channel='brow'in a?'brow':'nape'
    if(where==='--control'){console.log(name,channel,a[channel]);continue}
    const b=await inspect(where,name), delta=b[channel]-a[channel],mae=error(a.d,b.d)
    console.log(name,channel,a[channel],'to',b[channel],'delta px',delta,'head-window MAE',+mae.toFixed(3))
    if(down.includes(name))fall.push(delta)
    else if(up.includes(name))ascent.push(mae)
    else ends.push({mae,delta})
}
if(where!=='--control'){
    assert(fall.every(d=>d>=4&&d<=18),'Expected a modest visible downward change in all four descent views')
    assert(ends.every(x=>Math.abs(x.delta)<=2),'Entrance, turn or exit reference shifted')
    assert(Math.min(...ascent)>Math.max(...ends.map(x=>x.mae)),'Uphill changes do not exceed control variation')
    console.log('Visible posture change, unchanged controls and support. Visual inspection is still needed for naturalness.')
}
