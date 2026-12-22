import {readFileSync,writeFileSync,watch} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {build} from 'esbuild'
import http from 'node:http'
const read = path=>readFileSync(path, 'utf8')
// Keep every other 3DEP sample for the lightweight WebGL companion.
function browserElevation(){
  const raw=readFileSync('native/data/survey.bin')
  if(raw.length!==5500*3900*2)throw Error('Unexpected survey grid')
  const width=2750,height=1950,deltas=Buffer.alloc(width*height*2)
  for(let j=0;j<height;j++){
    let last=0
    for(let i=0;i<width;i++){
      const h=raw.readInt16LE(4*(j*5500+i))
      deltas.writeInt16LE(h-last,2*(j*width+i))
      last=h
    }
  }
  return JSON.stringify({width,height,x0:-10800,z0:-9300,step:12,meters:.05,data:deltas.toString('base64')})
}
async function bundle(){
  const js=(await build({entryPoints:['src/main.js'],bundle:true,write:false,minify:true,target:'es2022',legalComments:'inline'})).outputFiles[0].text
  const fonts=[['yellowtail',400],['barlow',600],['barlow',800],['barlow-condensed',700,'italic']].map(([name,weight,style='normal'])=>{
    const font=readFileSync('node_modules/@fontsource/'+name+'/files/'+name+'-latin-'+weight+'-'+style+'.woff2')
    return '@font-face{font-family:'+name+';font-style:'+style+';font-weight:'+weight+';src:url(data:font/woff2;base64,'+font.toString('base64')+') format("woff2")}'
  }).join('')
  const data=gzipSync('{"map":'+read('src/map.json')+',"elevation":'+browserElevation()+'}',{level:7}).toString('base64')
  const licenses=['yellowtail','barlow','barlow-condensed'].map(f=>read('node_modules/@fontsource/'+f+'/LICENSE')).join('\n')+read('node_modules/three/LICENSE')
  const html=read('src/index.html').replace('/*styles*/',()=>fonts+read('src/style.css')).replace('/*world*/',()=>data).replace('/*js*/',()=>js).replace('<!--licenses-->',()=>'<!--'+licenses+'-->')
  writeFileSync('Amherst.html',html)
  console.log('Built Amherst.html',Math.round(html.length/1024)+' KiB')
}
await bundle()
if(process.argv.includes('--serve')){
  let timer
  watch('src',()=>{clearTimeout(timer);timer=setTimeout(()=>bundle().catch(console.error),125)})
  http.createServer((req,res)=>{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(readFileSync('Amherst.html'))}).listen(5188,'127.0.0.1',()=>console.log('http://127.0.0.1:5188'))
}
