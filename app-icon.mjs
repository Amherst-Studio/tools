import {createCanvas,loadImage} from '@napi-rs/canvas'
import {readFileSync,writeFileSync} from 'node:fs'
const size=1024,canvas=createCanvas(size,size),g=canvas.getContext('2d')
const emblem=readFileSync('src/index.html','utf8').match(/<svg viewBox="0 0 82 80"[\s\S]*?<\/svg>/)[0]
const svg=emblem.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" ').replace('width="80" height="78"','width="820" height="800"')
const sunset=await loadImage(Buffer.from(svg))
const twilight=g.createLinearGradient(0,81,0,951)
twilight.addColorStop(0,'#383052');twilight.addColorStop(1,'#121f33')
g.fillStyle=twilight;g.beginPath();g.roundRect(82,82,860,860,194);g.fill()
g.strokeStyle='#544868';g.lineWidth=4;g.stroke()
g.drawImage(sunset,112,122,800,780)
writeFileSync('Unity/Assets/ValleyIcon.png',canvas.toBuffer('image/png'))
