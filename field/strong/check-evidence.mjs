// Read-only reference measurements for Strong Street at Wildwood driveway.
// Independent of production geometry, the Unity project and saved game data.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {existsSync,readFileSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createCanvas,loadImage} from '@napi-rs/canvas'

const here=dirname(fileURLToPath(import.meta.url))
let root=here
while(!existsSync(join(root,'src','road-survey.json'))){
   assert.notEqual(root,dirname(root),'Expected a project containing src/road-survey.json')
   root=dirname(root)
}
const data=JSON.parse(readFileSync(join(here,'evidence.json')))
function verified(name,digest){
   const bytes=readFileSync(join(root,'.cache',name))
   assert.equal(createHash('sha256').update(bytes).digest('hex'),digest,'Unexpected SHA-256 for '+name)
   return bytes
}
verified('farmroad/plans.pdf',data.plan.sha256)
const survey=JSON.parse(readFileSync(join(root,'src','road-survey.json')))
assert.equal(survey.wayIds[data.osm.wayIndex],data.osm.way)
assert.deepEqual(survey.points.find(p=>p[0]===data.osm.point[0]),data.osm.point)

// Zoom 19 tile coordinates. Sample at pixel centers with a bilinear filter.
const tile=(x,z)=>[
   (x/82350-72.515+180)*524288/360,
   (1-Math.asinh(Math.tan((42.39-z/111090)*Math.PI/180))/Math.PI)*262144
]
const [west,north]=tile(24,174).map(Math.floor)
const [east,south]=tile(80,230).map(Math.floor)
const width=(east-west+1)*256, height=(south-north+1)*256
const canvas=createCanvas(width,height).getContext('2d')
for(let i=west;i<=east;i++)for(let j=north;j<=south;j++){
   const key=i+'-'+j
   const image=await loadImage(verified('road-survey/'+key+'.jpg',data.ortho.sha256[key]))
   assert(image.width===256&&image.height===256,'Check ortho tile dimensions')
   canvas.drawImage(image,(i-west)*256,(j-north)*256)
}
const pixels=canvas.getImageData(0,0,width,height).data
function gray(i,j){
   const b=4*(i+j*width)
   return (pixels[b]+2*pixels[b+1]+pixels[b+2])*.25
}
function sample(x,z){
   const [u,v]=tile(x,z)
   const i=(u-west)*256-.5,j=(v-north)*256-.5
   const a=Math.floor(i),b=Math.floor(j),h=i-a,f=j-b
   return (gray(a,b)*(1-h)+gray(a+1,b)*h)*(1-f)+(gray(a,b+1)*(1-h)+gray(a+1,b+1)*h)*f
}

// U points eastward along the diagonal. V increases toward the school.
const c=1/Math.hypot(1,.413),s=-.413*c
const world=(u,v)=>[47+c*u-s*v,204.3+s*u+c*v]
const brightness=(u,v)=>sample(...world(u,v))
const mean=a=>a.reduce((n,q)=>n+q,0)/a.length
const millimeters=p=>p.map(x=>+x.toFixed(3))
function series(a,b,f,step=.01){
   return Array.from({length:1+Math.round((b-a)/step)},(_,i)=>[a+step*i,f(a+step*i)])
}
function average(a,b,f){return mean(series(a,b,f,.04).map(q=>q[1]))}
const scan=series(-11,11,u=>average(-.56,.56,v=>brightness(u,v)))
// Reject dark road texture and bright concrete landings outside this run.
const rungs=scan.filter(([u,y],i)=>u>-7&&u<9.4&&y>187&&scan[i-1][1]<y&&scan[i+1][1]<=y)
assert.equal(rungs.length,12,'Visible rung count')
function crest(u,a,b){
   const row=series(a,b,v=>average(-.18,.18,t=>brightness(u+t,v)))
   return [u,row.reduce((a,b)=>a[1]>=b[1]?a:b)[0]]
}
function fit(rows){
   const a=mean(rows.map(p=>p[0])),b=mean(rows.map(p=>p[1]))
   const slope=mean(rows.map(([u,v])=>(u-a)*(v-b)))/mean(rows.map(([u])=>(u-a)**2))
   return u=>b+slope*(u-a)
}
// Sample both rails between rungs. Fit the stop line separately. The
// endpoint stations are visual estimates where the paint meets each bank.
const gaps=rungs.slice(1).map(([u],i)=>(u+rungs[i][0])/2)
const top=fit(gaps.map(u=>crest(u,-1.36,-.44)))
const bottom=fit(gaps.map(u=>crest(u,.6,1.86)))
const stop=fit(series(1.06,7.5,u=>crest(u,2.1,3.4),.32).map(q=>q[1]))
const ends=(f,a,b)=>[a,b].map(u=>millimeters(world(u,f(u))))
assert.deepEqual(rungs.map(([u])=>millimeters(world(u,(top(u)+bottom(u))/2))),data.ortho.rungs)
assert.deepEqual([ends(top,-7.86,9.7),ends(bottom,-6.98,9.35)],data.ortho.rails)
assert.deepEqual(ends(stop,1.22,8.33),data.ortho.stop)

for(const [mode,python] of [['town','alignment/tools'],['laser','roof-scan/venv']]){
   execFileSync(join(root,'.cache',python,'bin/python'),['-IB',join(here,'read-evidence.py'),mode],{
      cwd:root,stdio:'inherit',env:{...process.env,PROJ_NETWORK:'OFF'}
   })
}
console.log('Evidence only. Verified plan hash, OSM identifiers, 4 tiles, 12 visible bars, two rails and the oblique stop-line fit.')
