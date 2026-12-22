// Native assembly only. Wildwood's original yellow bus spans the return
// lane on route 2277. Leave its browser source and base world untouched.
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

// This exact fixed layer is the existing native/data 0,1 mesh, before
// appending streets, buildings, new campus surfaces or garden instances.
// SHA-256 covers all positions AND the corresponding color triplets.
export function withoutWildwoodBus(key,original){
 if(key!=='0,1')return original
 assert(Buffer.isBuffer(original))
 assert.equal(original.length,1012*72,'Review changed Wildwood fixed layer before removing any triangles')
 assert.equal(createHash('sha256').update(original).digest('hex'),
  'd3dd9a53b25ac503d715a93475beac4b9a4afd19ae5cef637298f584911f16fc',
  'Unrecognized fixed geometry in Wildwood 0,1')
 return Buffer.alloc(0)
}
