// Check frame coverage and build contact sheets from the actual native captures.
// The originals are untouched. Visual approval still requires looking at them.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs'
import {createCanvas,loadImage} from '@napi-rs/canvas'
const key=process.argv[2]
assert(/^[a-zA-Z0-9_-]+$/.test(key))
const root='output/'+key+'/'
const read=name=>readFileSync(root+name,'utf8')
const log=read('run.txt')
const sheetRoot=root+'review/'
mkdirSync(sheetRoot,{recursive:true})
const travelers=[0,1,2],cars=['coupe','gt']
const inspect=log.includes('AMHERST cast testing orbit controls')
const blink=log.includes('AMHERST cast testing standing idle')
const scenes={
    travelers:['standing','face','follow'].flatMap(stem=>travelers.map(i=>stem+i)),
    movement:['walk','run'].flatMap(stem=>travelers.map(i=>stem+i)),
    cabin:cars.flatMap(name=>travelers.map(i=>'seat-'+name+i)),
    vehicles:cars.flatMap(name=>['chase','front','rear'].map(stem=>stem+'-'+name)),
    onroad:cars.flatMap(name=>['moving','brake','reverse'].map(stem=>stem+'-'+name)),
    climate:['evening','cloud','shower','wet-walk','eyes','parked-coupe','parked-gt'],
    windshield:cars.map(name=>'glass-'+name),
}
if(inspect)for(const key of ['orbit','detail'])scenes[key]=[...cars,...travelers.map(i=>'foot'+i)].map(id=>key+'-'+id)
if(blink)scenes.blink=travelers.map(i=>'blink-foot'+i)
if(existsSync(root+'controls.png'))scenes.controls=['controls']
const seen=new Set(),missing=[]
const bad=[]
for(const [name,list]of Object.entries(scenes)){
    const w=name==='windshield'?768:544,h=w*9/16,pad=16,cols=Math.min(3,list.length),pitch=h+48
    const sheet=createCanvas((w+pad)*cols+pad,pitch*Math.ceil(list.length/cols)+pad)
    const g=sheet.getContext('2d')
    g.fillStyle='#182025'
    g.fillRect(0,0,sheet.width,sheet.height)
    g.font='17px "Helvetica Neue", sans-serif'
    for(const [j,id]of list.entries()){
        assert(!seen.has(id),id)
        seen.add(id)
        const path=root+id+'.png'
        const x=pad+(w+pad)*(j%cols),y=pad+pitch*Math.floor(j/cols)
        if(existsSync(path)){
            const img=await loadImage(path)
            if(img.width!==1920||img.height!==1080)bad.push(id)
            g.drawImage(img,x,y,w,h)
            g.fillStyle='#e2e9e4'
            g.fillText(id,x,y+h+23)
        }else{
            missing.push(id)
            g.fillStyle='#dfa486'
            g.fillText(id+'   /   Missing',x,y+24)
        }
    }
    writeFileSync(sheetRoot+name+'.jpg',sheet.toBuffer('image/jpeg',95))
}
// Compare actual players at the same Cherry Lane spawn. The windshield row
// reuses CabinViews' car-local camera transform, target and 32-degree FoV.
// Older scenery, loading time and lighting may differ between builds.
const comparisons=[
    ['Earlier Valley GT','output/cabin-release/day.png','output/cabin-release/glass.png'],
    ['Current Valley GT',root+'chase-gt.png',root+'glass-gt.png'],
    ['Current coupe',root+'chase-coupe.png',root+'glass-coupe.png'],
]
if(comparisons.every(([,a,b])=>existsSync(a)&&existsSync(b))){
    const w=720,h=405,pad=18
    const sheet=createCanvas((w+pad)*3+pad,2*h+3*pad+50)
    const g=sheet.getContext('2d')
    g.fillStyle='#182025'
    g.fillRect(0,0,sheet.width,sheet.height)
    g.font='bold 22px "Helvetica Neue", sans-serif'
    for(const [j,[title,chase,glass]]of comparisons.entries()){
        const x=pad+j*(w+pad)
        g.fillStyle=j?'#f8f4e5':'#c3cfd1'
        g.fillText(title,x,41)
        g.drawImage(await loadImage(chase),x,50+pad,w,h)
        g.drawImage(await loadImage(glass),x,50+pad*2+h,w,h)
    }
    writeFileSync(sheetRoot+'before.jpg',sheet.toBuffer('image/jpeg',95))
}
const count=prefix=>log.split('\n').filter(row=>row.startsWith('AMHERST cast '+prefix+' ')).length
const report={target:log.match(/^AMHERST cast target (.*) fixed step/m)?.[1],captures:seen.size-missing.length,
    missing,wrongSize:bad,seated:count('seat'),standing:count('standing'),strides:count('stride'),drives:count('driving'),
    inspected:count('orbit'),doorContacts:count('door'),idles:count('idle'),rimChecks:count('steering'),
    faults:log.split('\n').filter(row=>/AMHERST cast fault|AMHERST failed/.test(row))}
writeFileSync(sheetRoot+'coverage.json',JSON.stringify(report,null,2)+'\n')
console.log(report)
assert(!missing.length&&!bad.length,'incomplete camera coverage')
assert.equal(report.seated,12)
assert.equal(report.standing,6)
assert.equal(report.strides,12)
assert.equal(report.drives,2)
if(inspect){assert.equal(report.inspected,5);assert.equal(report.doorContacts,2)}
if(blink)assert.equal(report.idles,3)
assert(!report.faults.length&&log.includes('AMHERST cast passed 3 adults 2 vehicles 6 pairings 12 gait tests 2 drives'),'native controls or pose checks failed')
