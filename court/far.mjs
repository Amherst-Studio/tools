// One textured ReadRooflines block. Use the same registered absolute
// vertices and material channels as the close mesh in world.bin.
import {writeFileSync} from 'node:fs'
import {Model} from '../../src/models.js'

export function courtRoofBytes(record,contact,shell,openings,site){
 const [x,,z]=record.anchor
 if(record.structure!==3531||record.osm!==217241442||x!==124.9||z!==-474.8||
    contact.anchor[0]!==x||contact.anchor[1]!==z)throw Error('Court roof registration')
 const m=new Model()
 shell(m,record,false)
 openings(m,record,false)
 site(m,record,contact,false)
 return texturedBlock(m,x,z)
}

export function texturedBlock(m,x,z){
 const n=m.pos.length
 if(!n||n%9||m.col.length!==n)throw Error('Court surface size')
 // Negative markers pass unchanged into DecodeSurface(-3). A mixed UV
 // slot would silently bind the entire face to its first vertex's texture.
 for(let i=0;i<n;i+=9){
   const id=m.col[i]
   if(id<0&&(!Number.isInteger(id)||id< -32||id===-5||
       id!==m.col[i+3]||id!==m.col[i+6]))throw Error('Court surface slot '+id)
 }
 const data=Buffer.alloc(24+8*n)
 data.writeInt32LE(1)
 data.writeFloatLE(x,4);data.writeFloatLE(z,8)
 data.writeInt32LE(Math.floor(x/144),12);data.writeInt32LE(Math.floor(z/144),16)
 data.writeInt32LE(8*n,20)
 for(let i=0;i<n;i++){
   if(!Number.isFinite(Math.fround(m.pos[i]))||!Number.isFinite(Math.fround(m.col[i])))throw Error('Court surface vertex')
   data.writeFloatLE(m.pos[i],24+4*i)
   data.writeFloatLE(m.col[i],24+4*(n+i))
 }
 return data
}

export function writeCourtRoof(record,contact,shell,openings,site){
 const bytes=courtRoofBytes(record,contact,shell,openings,site)
 writeFileSync('Unity/Assets/Resources/CourtRoof.bytes',bytes)
 return (bytes.length-24)/72
}
