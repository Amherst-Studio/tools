// Static integrity check for the two local capture sets. Render the
// comparison page manually to assess controls and the responsive layout.
import {readFileSync as read,existsSync} from 'node:fs'
import {loadImage,createCanvas} from '@napi-rs/canvas'
import {strict as assert} from 'node:assert'
const view=read('Amherst-Views.html','utf8'),source=view.split('<script>')[1].split('</script>')[0]
new Function(source)
const rows=new Function(source.slice(0,source.indexOf('function show('))+';return views')()
const names=new Set(rows.map(row=>row[2]))
assert.equal(names.size,rows.length)
assert(rows.length>=484)
const schoolWalk=rows.filter(r=>r[2].startsWith('walkway-'))
assert.deepEqual(schoolWalk.map(r=>r[7]).sort(),read('scripts/schoolpath-views.csv','utf8').trim().split('\n').map(r=>r.split(',')[0]).sort())
for(const [,,key,,plate,after,before,frame] of schoolWalk){
 assert.equal(key,'walkway-'+frame)
 assert.equal(after,'schoolpath-release')
 assert.equal(before,'schoolpath-earlier')
 assert(existsSync(plate))
}
assert(existsSync('output/schoolpath-ride/arrival.png'))
assert(existsSync('output/schoolpath-final-home/section-19.png'))
const quadViews=rows.filter(r=>r[2].startsWith('quad-'))
assert.deepEqual(quadViews.map(r=>r[7]).sort(),read('scripts/quad-views.csv','utf8').trim().split('\n').map(r=>r.split(',')[0]).sort())
for(const [,,key,,plate,after,before,frame] of quadViews){
 assert.equal(key,'quad-'+frame)
 assert.equal(after,'quad-release')
 assert.equal(before,'quad-before')
 assert(existsSync(plate))
}
assert(existsSync('output/quad-drive/arrival.png'))
assert(existsSync('output/quad-entry/rain.png'))
const parkingViews=rows.filter(r=>r[2].startsWith('bay-'))
assert.deepEqual(parkingViews.map(r=>r[7]).sort(),read('scripts/bay-views.csv','utf8').trim().split('\n').map(r=>r.split(',')[0]).sort())
for(const [,,key,,plate,after,before,frame] of parkingViews){
 assert.equal(key,'bay-'+frame)
 assert.equal(after,'bays-native')
 assert.equal(before,'bays-before')
 assert(existsSync(plate))
}
assert(existsSync('output/bays-drive/route.png'))
assert(existsSync('output/bays-lookup/under-rain.png'))
const apronViews=rows.filter(r=>r[2].startsWith('lot-'))
assert.deepEqual(apronViews.map(r=>r[7]).sort(),read('scripts/apron-views.csv','utf8').trim().split('\n').map(r=>r.split(',')[0]).sort())
for(const [,,key,,plate,after,before,frame] of apronViews){
 assert.equal(key,'lot-'+frame)
 assert.equal(after,'aprons-native')
 assert.equal(before,'aprons-old')
 assert(existsSync(plate))
}
assert(existsSync('output/aprons-road/route.png'))
const reservoirs=rows.filter(r=>r[2].startsWith('reservoir-'))
const lakes=read('scripts/reservoir-views.csv','utf8').trim().split('\n').map(r=>r.split(',')[0])
assert.deepEqual(reservoirs.map(r=>r[7]).sort(),lakes.filter(id=>!['campus','puffer'].includes(id)).sort())
for(const [,,key,,aerial,after,before,frame]of reservoirs){
 assert.equal(key,'reservoir-'+frame)
 assert.equal(after,'waters-native')
 assert.equal(before,'waters-original')
 assert(existsSync(aerial))
}
for(const weather of ['rain','mist'])assert(existsSync('output/waters-native/'+weather+'.png'))
const frontage=rows.filter(r=>r[2].startsWith('frontage-'))
assert.deepEqual(frontage.map(r=>r[7]).sort(),read('scripts/frontage-views.csv','utf8').trim().split('\n').map(line=>line.split(',')[0]).sort())
for(const [,,key,,reference,after,before,frame] of frontage){
 assert.equal(key,'frontage-'+frame)
 assert.equal(reference,'Amherst-Streets.html#'+frame)
 assert.equal(after,'frontages-green')
 assert.equal(before,'frontages-before')
}
const loopfront=rows.filter(r=>r[2].startsWith('loopfront-'))
assert.deepEqual(loopfront.map(r=>r[7]).sort(),read('scripts/loopfront-views.csv','utf8').trim().split('\n').map(line=>line.split(',')[0]).sort())
for(const [,,key,,reference,after,before,frame] of loopfront){
 assert.equal(key,'loopfront-'+frame)
 assert.equal(reference,'Amherst-Roads.html#green')
 assert.equal(after,'loopfront-views')
 assert.equal(before,'loopfront-before')
}
const pleasant=rows.filter(r=>r[2].startsWith('pleasant-'))
assert.deepEqual(pleasant.map(r=>r[7]).sort(),read('scripts/pleasant-views.csv','utf8').trim().split('\n').map(line=>line.split(',')[0]).sort())
for(const [,,key,,reference,after,before,frame]of pleasant){
 assert.equal(key,'pleasant-'+frame)
 assert(existsSync(reference))
 for(const folder of [after,before])assert(existsSync('output/'+folder+'/'+frame+'.png'))
}
assert(existsSync('output/pleasant-film/pleasant.mp4')&&existsSync('output/pleasant-window/arrival.png'))
const bed=rows.filter(r=>r[2].startsWith('bed-'))
assert.deepEqual(bed.map(r=>r[7]).sort(),read('scripts/roadbed-views.csv','utf8').trim().split('\n').map(line=>line.split(',')[0]).sort())
for(const [, ,key,,reference,after,before,frame] of bed){
 assert.equal(key,'bed-'+frame)
 assert.equal(after,'roadbed-views')
 assert.equal(before,'roadbed-before')
 assert(existsSync(reference))
}
for(const path of ['roadbed-film/garage.mp4','roadbed-map/garage-route.png','roadbed-grade/contact.csv'])
 assert(existsSync('output/'+path),path)
const bridges=rows.filter(r=>r[2].startsWith('bridge-'))
assert.equal(bridges.length,15)
assert.deepEqual(bridges.map(r=>r[7]).sort(),read('scripts/bridge-views.csv','utf8').trim().split('\n').map(line=>line.split(',')[0]).sort())
for(const [, ,key,,reference,after,before,frame] of bridges){
 assert.equal(key,'bridge-'+frame)
 assert.equal(after,'overpass-views')
 assert.equal(before,'gradecurve-before')
 assert(existsSync(reference),reference)
}
for(const path of ['overpass-film/hadley.mp4','overpass-map/bridge-route.png','overpass-map/under-route.png','overpass-map/rocky-route.png'])
 assert(existsSync('output/'+path),path)
assert.equal(rows.filter(r=>r[2].startsWith('edges-')).length,18)
assert.equal(rows.filter(r=>r[2].startsWith('asphalt-')).length,20)
const corners=read('Amherst-Corners.html','utf8')
new Function(corners.split('<script>')[1].split('</script>')[0])
const traces=JSON.parse(read('output/alignment-study/trace.js','utf8').split('window.cornerTrace=')[1])
for(const site of ['emily','sheerman']){
 assert.equal(traces.source,'railbend-ride')
 const t=traces[site]
 assert(t.frames.length>90&&t.frames[0][0]===0&&t.frames.at(-1)[0]===t.elapsedMs)
 assert(t.frames.every(([ms,x,z,yaw,s],i)=>[ms,x,z,yaw,s].every(Number.isFinite)&&(!i||ms>t.frames[i-1][0])&&Math.max(Math.abs(x),Math.abs(z))<23))
 assert(t.frames[t.closestFrame]&&t.minGap>.1)
}
for(const site of ['weaver','emily','sheerman','rails']){
 for(const suffix of ['','-pack','-align']){
    const im=await loadImage('output/alignment-study/'+site+suffix+'.png')
    assert(im.width===832&&im.height===832)
 }
 if(site==='rails')continue
 for(const frame of site==='weaver'?['air','turn','sign']:['air','turn']){
    const im=await loadImage('output/railbend/'+site+'-'+frame+'.png')
    assert(im.width===1920&&im.height===1080)
 }
}
for(const row of rows.filter(r=>r[2].startsWith('asphalt-')))assert(existsSync(row[4].split('#')[0]))
assert.equal(rows.filter(row=>row[2].startsWith('beacon-')).length,21)
const steps=new Function(source.slice(source.indexOf('const steps=['),source.indexOf('function step(i)'))+';return steps')()
assert.equal(steps.length,9)
for(const [,path] of steps)assert(existsSync('output/beacon3-'+path+'.png'),path)
assert.equal(rows.filter(row=>row[2].startsWith('banks-')).length,22)
const valley=read('Amherst-Valley.html','utf8').split('<script>')[1].split('</script>')[0]
new Function(valley)
const gallery=new Function('const '+valley.slice(valley.indexOf('shots=['),valley.indexOf('const places'))+';return shots.map(row=>row[4].map(camera=>source(camera[1])))')()
assert(gallery.length>=12&&gallery[9].length===9&&gallery[10].length===8&&gallery[11].length===9)
for(const file of gallery.flat())assert(existsSync(file),file)
console.log(gallery.flat().length,'valley scenes in',gallery.length,'groups')
const thumb=createCanvas(64,36).getContext('2d')
for(let [,,n,,url,after,before,frame=n]of rows){
 const dirs=[before||(url?'lane-stream':'orchard-before'),after||(url?'shore-grid':'shore-grid-homes')]
 const frames=[]
 for(const d of dirs){
   const file='output/'+d+'/'+frame+'.png'
   const im=await loadImage(file)
   assert.equal(im.width,1920);assert.equal(im.height,1080)
   thumb.drawImage(im,0,0,64,36)
   const colors=thumb.getImageData(0,0,64,36).data
   frames.push(colors.filter((c,k)=>k%4===1))
 }
 assert.notDeepEqual(frames[0],frames[1],n+' repeated captures')
}
for(const p of view.matchAll(/href="([^"]+)"/g))if(!p[1].startsWith('https:')&&p[1]!=='data:,')assert(existsSync(p[1].split('#')[0]),p[1])
console.log('Static comparison files present for '+names.size+' views. Each pair has two distinct 1920 × 1080 captures.')

// A missing array separator can parse as a property access in JavaScript
// and hide every location after it. Check both lists before running the UI.
const roads=read('Amherst-Roads.html','utf8').split('<script>')[1].split('</script>')[0]
new Function(roads)
const sites=new Function(roads.slice(roads.indexOf('const scenes='),roads.indexOf('function choose('))+';return scenes')()
const turns=JSON.parse(roads.split('const turns=')[1].split('\n')[0].replaceAll("'",'"'))
assert(sites.length===28&&sites.every(s=>Array.isArray(s)&&s.length===5))
for(const id of ['eastman','cherry','court-stop','cottage','eames'])assert(sites.some(s=>s[2]===id),id)
assert.equal(new Set(sites.map(row=>row[2])).size,sites.length)
assert(sites.some(row=>row[2]==='market'))
const sets=new Function(roads.slice(roads.indexOf('const fieldSets='),roads.indexOf('function choose('))+';return fieldSets')()
for(const [id,[anchor,...cameras]] of Object.entries(sets)){
 assert(sites.some(row=>row[2]===id)&&names.has('fields-'+anchor))
 assert.equal(cameras.length,6)
 for(const suffix of ['.png','-paint.png']){
   const im=await loadImage('output/fields-study/'+id+suffix)
   assert(im.width===1024&&im.height===1024)
 }
 const dir=id==='transportation'?'regional-yard/bus-':'regional-track/field-'
 for(const [,shot]of cameras)assert(existsSync(id==='eastbend'&&shot!=='drive'?'output/regional-approach/field-'+shot+'.png':shot==='visit-2'?'output/regional-paths/visit-2.png':'output/'+dir+shot+'.png'))
}
const shores=new Function(roads.slice(roads.indexOf('const pondSets='),roads.indexOf('function choose('))+';return pondSets')()
for(const [key,[frame,...cameras]] of Object.entries(shores)){
 assert(sites.some(row=>row[2]===key)&&names.has('banks-'+frame))
 assert.equal(cameras.length,6)
 for(const suffix of ['.png','-paint.png']){
   const im=await loadImage('output/pond-study/'+key+suffix)
   assert(im.width===1024&&im.height===1024)
 }
 for(const [,shot] of cameras)assert(existsSync('output/northshore-'+shot+'.png'))
}
const pond=JSON.parse(read('output/pond-study/drive.js','utf8').split('window.beachTrace=')[1])
const [cx,cz,extent]=JSON.parse(read('output/pond-study/proof.json','utf8')).northbeach
assert.deepEqual(pond.crop,{x:cx,z:cz,span:extent})
assert(pond.frames.length===pond.updates&&pond.frames[0][0]===0&&pond.frames.at(-1)[4]===0)
assert(pond.frames.every(([t,e,s,y,v],i)=>[t,e,s,y,v].every(Number.isFinite)&&(!i||pond.frames[i-1][0]<t)&&Math.max(Math.abs(e-cx),Math.abs(s-cz))<extent/2-2))
assert(pond.entrance>0&&pond.entrance<pond.frames.at(-1)[0])
console.log(pond.frames.length,'North Beach poses from',pond.source)
const pair=JSON.parse(read('output/pond-study/turn.js','utf8').split('window.cherryTurns=')[1])
assert.equal(pair.length,2)
for(const turn of pair){
 assert(turn.frames.length>100&&turn.frames[0][0]===0&&turn.stop_s>.6)
 assert(turn.frames.every(([t,e,s,y,v],i)=>[t,e,s,y,v].every(Number.isFinite)&&(!i||turn.frames[i-1][0]<t)))
 assert(Math.abs(turn.elapsed_s-turn.frames.at(-1)[0]/1000)<.01)
 assert(turn.corner>0&&turn.corner<turn.frames.at(-1)[0])
}
assert.equal(pair[1].source,pond.source)
assert(pair[1].turn_deg<pair[0].turn_deg&&pair[1].peak_deg<4)
const homeViews=JSON.parse(roads.split('const homeViews=')[1].split('\n')[0].replaceAll("'",'"'))
assert.equal(homeViews.length,6)
for(const [,file]of homeViews)assert(existsSync('output/loopfront-views/'+file+'.png'))
const cover=await loadImage('output/road-reference/green-player.png')
assert(cover.width===1090&&cover.height===1090)
for(const [,file]of turns)assert(existsSync('output/market-town/'+file+'.png'))
const {frames,source:rideFolder}=JSON.parse(read('output/market-study/trace.js','utf8').split('window.pleasantTrace=')[1])
assert(/^[a-z0-9-]+$/.test(rideFolder))
const summary=JSON.parse(read('output/'+rideFolder+'/junction.json','utf8'))
assert(frames.length>100&&frames[0][0]===0&&frames.at(-1)[4]===0)
assert(frames.every((r,i)=>r.length===5&&r.every(Number.isFinite)&&(!i||r[0]>frames[i-1][0])))
assert(Math.abs(summary.elapsed_s-frames.at(-1)[0]/1000)<.01)
const school=JSON.parse(read('output/fields-study/drive.js','utf8').split('window.schoolTrace=')[1])
const {x,z,span}=school.crop
assert.deepEqual(school.crop,JSON.parse(read('output/fields-study/proof.json','utf8')).eastbend)
assert(school.frames.length===school.updates&&school.frames[0][0]===0)
assert(school.frames.every(([t,e,s,y,v],i)=>[t,e,s,y,v].every(Number.isFinite)&&(!i||school.frames[i-1][0]<t)&&Math.max(Math.abs(e-x),Math.abs(s-z))<span/2-2))
assert(school.crossing>0&&school.crossing<school.corner&&school.corner<school.frames.at(-1)[0])
assert(Math.abs(school.frames.find(p=>p[0]>=school.crossing)[2]-1064)<1)
assert(Math.abs(school.frames.find(p=>p[0]>=school.corner)[3]+135)<6)
console.log(school.frames.length,'school poses from',school.source)
for(const name of ['market','market-paint']){
 const im=await loadImage('output/market-study/'+name+'.png')
 assert(im.width===924&&im.height===924)
}
console.log(sites.length,'street views,',turns.length,'junction cameras and',frames.length,'car poses from',rideFolder)
