import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Scene, Vector3} from 'three'
import {City,physicsReady} from '../blocks.js'
import {configureLayout,lots} from '../layout.js'
import {CLASSIC,address,normalizeSeed,neighbor,readAddress,shareURL,IslandHistory} from '../seeds.js'

await physicsReady
const v=(x,y,z)=>new Vector3(x,y,z)
const root='https://example.test/'
const step=(city,n)=>{for(let i=0;i<n;i++)city.step(1/60)}
const layout=place=>{
  configureLayout(place.code)
  return JSON.stringify(lots)
}

test('Classic is the default, with deterministic nearby islands in all directions',()=>{
  const home=address()
  assert.equal(home.code,0)
  assert.equal(home.seed,CLASSIC)
  assert.deepEqual(readAddress(root),home)
  assert.deepEqual(readAddress(root+'?seed=%20&x=NaN&z=2.5'),home)
  const east=neighbor(home,1,0),north=neighbor(home,0,-1)
  assert(east.code && north.code && east.code!==north.code)
  assert.deepEqual(neighbor(east,0,-1),neighbor(north,1,0))
  assert.deepEqual(neighbor(north,0,1),home)
  const start=layout(home),next=layout(north)
  assert.notEqual(start,next)
  assert.notEqual(layout(east),next)
  assert.equal(layout(address(CLASSIC,0,-1)),next)
  assert.equal(layout(home),start)
})

test('Shared links preserve coordinates, Unicode, punctuation and truncated seeds',()=>{
  assert.equal(normalizeSeed('  Cafe\u0301  SUN  '),'Café SUN')
  assert.equal(normalizeSeed('🌴'.repeat(40)),'🌴'.repeat(32))
  for(const seed of ['MEGA-DUCK','Mañana / ☀ + ?x=12&z=2#', 'x'.repeat(31)+' y', '']){
    const place=address(seed,-481,9012)
    const url=shareURL(place,root)
    assert.deepEqual(readAddress(url),place)
    assert.deepEqual(neighbor(neighbor(place,-4,2),4,-2),place)
  }
})

test('Island history refreshes revisits and evicts only the oldest distinct island',()=>{
  const history=new IslandHistory()
  const places=Array.from({length:17},(_,i)=>address('FERRY',i,0))
  for(let i=0;i<16;i++)history.remember(places[i],{i})
  history.remember(places[0],{i:42})
  history.remember(places[16],{i:16})
  assert.equal(history.take(places[1]),undefined)
  assert.deepEqual(history.take(places[0]),{i:42})
  assert.equal(history.take(places[0]),undefined)
  assert.deepEqual(history.take(places[16]),{i:16})
})

function visit(place,fn){
  configureLayout(place.code)
  const island={reset(){},raycast(){return Infinity},damage(){return []}}
  const city=new City(new Scene(),island,()=>{},false,place.code)
  try{return fn(city)}
  finally{city.world.free()}
}

function conserving(city){
  let n=city.broken
  for(const item of [...city.towers,...city.chunks])n+=item.cells.length
  assert.equal(n,city.total)
}
function materials(piece){
  return piece.cells.map(i=>piece.a[i])
}
function topPoint(piece){
  const high=v(0,-Infinity,0)
  const at=v()
  for(const k of piece.cells){
    at.set(k%23-11,Math.floor(k/529)+.5,Math.floor(k/23)%23-11).applyMatrix4(piece.mesh.matrixWorld)
    if(at.y>high.y)high.copy(at)
  }
  return high
}

test('A round trip restores holes, a rotated grabbed wall and a separate falling building',()=>{
  const history=new IslandHistory()
  const a=address('MEGA-DUCK'), b=neighbor(a,-1,1)
  const origin=v(8,24.72,69)
  const aim=v(10,Math.hypot(10,51)*Math.tan(.083),-51).normalize()
  const start=visit(a,city=>{
    const distance=city.trace(origin,aim)
    assert.equal(city.target?.id,0)
    const hit=origin.clone().addScaledVector(aim,distance+.1)
    assert(city.solid(hit.x,hit.y,hit.z))
    assert(city.grab(origin,aim))
    const part=city.held
    city.holdGoal=v(16,26,48)
    step(city,55)
    city.release()
    step(city,900)
    assert(city.chunks.includes(part))
    assert(part.body.isSleeping())
    assert(part.mesh.quaternion.angleTo(city.towers[0].mesh.quaternion)>.1)
    assert.equal(city.solid(hit.x,hit.y,hit.z),0)
    assert(city.trace(origin,aim)>distance+1)
    // Remove a cell from the rotated piece in its new coordinate frame.
    const tip=topPoint(part)
    const removed=city.blast(tip,.7,0,'saw',v(0,1,0))
    assert.equal(removed,1)
    step(city,480)
    conserving(city)
    const piece=city.chunks.reduce((p,q)=>p.cells.length>q.cells.length?p:q)
    assert(piece.body.isSleeping())
    const high=topPoint(piece),above=high.clone().add(v(0,8,0))
    const t=city.trace(above,v(0,-1,0))
    assert.equal(city.target===piece,true)
    history.remember(a,city.snapshot())
    return {hit,high,above,t,position:piece.mesh.position.clone(),q:piece.mesh.quaternion.clone(),
      colors:materials(piece),fixed:materials(city.towers[0]),broken:city.broken}
  })
  const other=visit(b,city=>{
    assert.equal(city.down+city.broken+city.chunks.length,0)
    // Removing the foundation frees the superstructure as a rotating body.
    for(let y=.5;y<5;y++)city.blast(v(18,y,18),17,1,'saw',v(0,1,0))
    step(city,8)
    assert.equal(city.down,1)
    const part=city.chunks[0]
    assert(part && part.vel.y<0)
    conserving(city)
    history.remember(b,city.snapshot())
    return {mass:part.cells.length,velocity:part.vel.clone(),center:part.com.clone(),broken:city.broken}
  })
  visit(address(),city=>{
    assert.equal(city.seed,0)
    assert.equal(city.down+city.chunks.length+city.broken,0)
    assert.equal(city.towers[0].name,'Crown Plaza')
  })
  visit(b,city=>{
    city.restore(history.take(b))
    conserving(city)
    assert.equal(city.broken,other.broken)
    assert.equal(city.down,1)
    assert.equal(city.towers[0].cells.length,0)
    assert.equal(city.towers[0].mesh.visible,false)
    const part=city.chunks[0]
    assert.equal(part.cells.length,other.mass)
    assert(part.vel.distanceTo(other.velocity)<.001)
    assert(part.com.distanceTo(other.center)<.001)
    step(city,2)
    assert(part.com.y<other.center.y)
  })
  visit(a,city=>{
    const original=city.total
    city.restore(history.take(readAddress(shareURL(a,root))))
    conserving(city)
    assert.equal(city.broken,start.broken)
    const {hit,above,high}=start
    assert.equal(city.solid(hit.x,hit.y,hit.z),0)
    assert.deepEqual(materials(city.towers[0]),start.fixed)
    assert(city.chunkSolid(high.x,high.y,high.z))
    assert(Math.abs(city.trace(above,v(0,-1,0))-start.t)<.002)
    const piece=city.target
    assert(piece?.body.isSleeping())
    assert(piece.mesh.position.distanceTo(start.position)<.001)
    assert(piece.mesh.quaternion.angleTo(start.q)<.002)
    assert.deepEqual(materials(piece),start.colors)
    city.reset()
    assert.equal(city.chunks.length+city.down+city.broken,0)
    assert(city.solid(hit.x,hit.y,hit.z))
    assert.equal(city.total,original)
    conserving(city)
  })
  configureLayout(0)
})
