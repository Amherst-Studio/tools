import {copyFileSync as copy,constants,readFileSync as read} from 'node:fs'
import {createHash} from 'node:crypto'
const stage=(file,to)=>{
  const target='Unity/Assets/'+to
  copy('native/'+file,target,constants.COPYFILE_FICLONE)
  console.log(target,createHash('sha256').update(read(target)).digest('hex').slice(0,12))
}
for(const file of ['index.bin','kit.bin','world.bin','heights.bin','survey.bin','routes.bin','reservoirs.bin'])stage('data/'+file,'StreamingAssets/Amherst/'+file)
for(const file of ['barlow600.ttf','barlow800.ttf','yellowtail400.ttf','barlow.txt','yellowtail.txt'])stage(file,'Resources/'+file)
