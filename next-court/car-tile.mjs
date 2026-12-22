import {openSync,readFileSync,readSync,closeSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
const tile='1,-4'
export function readTile(root){
 const [offset,len]=JSON.parse(readFileSync(root+'/index.bin'))[tile],slab=Buffer.alloc(len),f=openSync(root+'/world.bin')
 readSync(f,slab,0,len,offset);closeSync(f)
 const raw=inflateSync(slab),end=4+raw.readUInt32LE(),[rows,obstacles]=JSON.parse(raw.subarray(4,end))
 return {rows,obstacles}
}
