// Control signatures from the two unchanged yards. Check both the seed
// polygons and their actual emitted weathering and garden triangles.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {Model} from '../../../src/models.js'
import {loopSites,cars} from '../../loop-sites.mjs'
import {gardenStrip} from '../../door-yard.mjs'
import {weatherApron} from '../../loop-weathering.mjs'
// Node 22 and 26 can differ before float packing. Pin the exact
// shipped Float32 stream for geometry and the full seed values for RNG.
const packed=(...v)=>createHash('sha256').update(Buffer.from(Float32Array.from(v.flat()).buffer)).digest('hex')
const digest=(...v)=>createHash('sha256').update(JSON.stringify(v)).digest('hex')
for(const [x,id,seed,render] of [
 [662,1077,'bce5ec9a488f29e33ce476e89e326c26177886504d998f7bbdf8f834244ab370','0cacb4cf68cd4c51a5c6558d05a962603314e67681c6a91104c1552d4e302835'],
 [705.4,1078,'1f67433556619e67dd2f258dbc2dd249ed9e5c40901849d9423206691c517cfe','022f48cfc53737d3081cf0eb00f6aadd45b84caaf2decc2cddce1068defc01e0']
]){
 const h=[...loopSites.values()].find(h=>h.x===x),d=h.drive,g=d.surface.grain
 assert.equal(g.id,id)
 assert.equal(digest(g.ring,g.walk?.ring,d.worldLine,h.world(...d.mail)),seed)
 const a=new Model(),b=new Model()
 weatherApron(a,d);gardenStrip(b,h,[])
 assert.equal(packed(a.pos,a.col,b.pos,b.col),render,'grain changed at '+id)
 console.log(id,a.pos.length/9,b.pos.length/9,'unchanged')
}
const h=loopSites.get('723.7,-1126.1'),d=h.drive,G=d.surface.landcover
assert.equal(h.townStructure,4591);assert.equal(G.id,1090)
assert(!d.surface.grain&&G.ring!==d.surface.ring)
assert.equal(digest(G.ring,G.walk.ring,d.worldLine,h.world(...d.mail)),
 '7417e6eab3476149f9a390772b64ee37e202c248b76d8800bc16781e27ced4ee')
assert.deepEqual(cars.find(c=>c[0]===49),[49,717.4696258575975,-1106.613283905511,.15536298598742393])
console.log('1090 old landcover, guide, mailbox and vehicle retained')
