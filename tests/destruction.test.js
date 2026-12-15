import {test, beforeEach} from 'node:test'
import assert from 'node:assert/strict'
import {Scene, Vector3} from 'three'
import {Ray} from '@dimforge/rapier3d-compat'
import {City,lots,physicsReady} from '../blocks.js'
import {HALF,districtAt,districts,parks} from '../layout.js'
import {construct} from '../architecture.js'

await physicsReady
const v=(x,y,z)=>new Vector3(x,y,z)
const events=[]
const island={reset(){},raycast(){return Infinity},damage(){return []}}
const world=new City(new Scene(),island,kind=>events.push(kind))
beforeEach(()=>{
  world.reset()
  events.length=0
})
function step(frames=1){
  for(let i=0;i<frames;i++)world.step(1/60)
}
function conserved(){
  const fixed=world.towers.reduce((n,b)=>n+b.cells.length,0)
  const loose=world.chunks.reduce((n,b)=>n+b.cells.length,0)
  assert.equal(fixed+loose+world.broken,world.total)
  for(const piece of world.chunks){
    assert(piece.cells.every(i=>piece.a[i]))
    assert(Math.abs(piece.body.mass()-piece.cells.length)<.01)
  }
}
function highestBlock(piece){
  const cells=piece.cells.map(i=>v(i%23-11,Math.floor(i/529)+.5,Math.floor(i/23)%23-11)
    .applyMatrix4(piece.mesh.matrixWorld))
  return cells.reduce((a,b)=>a.y>b.y?a:b)
}

test('The island covers about 13 times the original area with over half a million blocks',()=>{
  const areaRatio=(HALF/83)**2
  assert(areaRatio>=12.95)
  assert(lots.length>=13*15)
  assert.equal(new Set(lots.map(([x,z])=>districtAt(x,z))).size,districts.length)
  const plots=lots.concat(parks)
  assert.equal(new Set(plots.map(p=>p.join())).size,plots.length)
  assert(plots.every(([x,z])=>Math.max(Math.abs(x),Math.abs(z))+18<=HALF))
  assert(world.total>500000)
})

test('All building cells fit their lot and connect to a foundation',()=>{
  // Pack a padded 32 by 32 storey so that no neighbour crosses a row boundary.
  const offsets=[1,-1,32,-32,1024,-1024]
  for(let id=0;id<lots.length;id++){
    const coords=new Set()
    const name=construct(id,(x,y,z,color)=>{
      assert(Number.isInteger(x)&&Number.isInteger(y)&&Number.isInteger(z))
      assert(Math.abs(x)<=10&&Math.abs(z)<=10&&y>=0&&y<86&&color>0)
      coords.add(x+11+(z+11)*32+y*1024)
    })
    assert.equal(coords.size,world.towers[id].total,name)
    const queue=[]
    for(const i of coords)if(i<1024){queue.push(i);coords.delete(i)}
    assert(queue.length>0,name)
    for(const i of queue)for(const offset of offsets){
      if(coords.delete(i+offset))queue.push(i+offset)
    }
    assert.equal(coords.size,0,name)
  }
})

test('A small laser cut opens a passage that survives streaming out and back',()=>{
  const origin=v(8,24.7,66),direction=v(18,27,18).sub(origin).normalize()
  const t=world.trace(origin,direction)
  assert(t>30&&t<50)
  const point=origin.clone().addScaledVector(direction,t+.03)
  const affected=world.blast(point,2.1,10,'laser')
  step()
  assert(affected>0&&affected<150)
  assert(world.trace(origin,direction)>t+1)
  assert.equal(world.solid(point.x,point.y,point.z),0)
  assert(world.towers.slice(1).every(b=>b.total===b.cells.length))
  assert.equal(world.chunks.length,0)
  world.view(v(-255,20,-250),true)
  assert.equal(world.towers[0].full,false)
  world.view(origin,true)
  assert.equal(world.towers[0].full,true)
  assert(world.trace(origin,direction)>t+1)
  conserved()
})

test('Unsupported storeys fall, rotate and fracture into massive sections on impact',()=>{
  const initial=world.towers.map(b=>b.cells.length)
  // Remove seven horizontal slices so the structure has room to pick up speed.
  for(let y=.5;y<7;y++)world.blast(v(18,y,23),20,1,'saw',v(0,1,0))
  step()
  assert.equal(world.chunks.length,1)
  const chunk=world.chunks[0],y=chunk.com.y
  assert(chunk.cells.length>1000)
  assert(events.includes('fall'))
  conserved()
  step(14)
  assert(chunk.com.y<y)
  assert(chunk.mesh.quaternion.angleTo(world.towers[0].mesh.quaternion)>.005)
  step(45)
  assert(events.includes('crash'))
  assert(world.chunks.length>=2)
  assert(world.chunks.filter(b=>b.owner===0&&b.fractures>0&&b.cells.length>100).length>=2)
  conserved()
  world.reset()
  assert.deepEqual(world.towers.map(b=>b.cells.length),initial)
  assert.equal(world.chunks.length+world.rubble.parts.length+world.broken+world.down,0)
  assert.equal(world.world.bodies.len(),0)
})

test('A grabbed section carries its own part of the Crown sign',()=>{
  const tower=world.towers[0]
  const origin=v(8,24.72,69),aim=v(18,26,26).sub(origin).normalize()
  assert(world.grab(origin,aim))
  step() // Rebuild the remaining wall after the pull.
  const piece=world.held
  const printed=[...tower.marks.keys()].filter(face=>piece.a[face>>3])
  assert(printed.length>0 && printed.length<tower.marks.size)
  assert(printed.every(face=>!tower.a[face>>3]))
  // Each printed face has four vertices. The newly exposed sides stay plain.
  const panel=piece.mesh.geometry.getAttribute('panel')
  let vertices=0
  for(let i=0;i<panel.count;i++)if(panel.getZ(i)===3)vertices++
  assert.equal(vertices,4*printed.length)
  conserved()
})

test('From the spawn pad the magnet pulls a wall clear and throws it into the tower',()=>{
  const origin=v(8,24.72,69)
  const direction=v(10,Math.hypot(10,51)*Math.tan(.083),-51).normalize()
  assert(world.grab(origin,direction))
  const piece=world.held
  const goal=origin.clone().addScaledVector(direction,world.holdDistance)
  step(60)
  assert(piece.com.distanceTo(goal)<1,'A slanted pull wedged the wall in its original opening')
  const before=world.broken
  world.release(direction)
  step(50)
  assert(events.includes('crash'))
  assert(world.broken>before)
  conserved()
})

test('A grabbed wall lands, remains targetable, can be split again and thrown',()=>{
  const origin=v(8,24.7,66),direction=v(18,27,18).sub(origin).normalize()
  assert(world.grab(origin,direction))
  const piece=world.held
  world.holdGoal=v(16,26,48)
  step(50)
  assert(piece.com.distanceTo(world.holdGoal)<1)
  conserved()
  world.release()
  // Wait longer than the longest rubble lifetime. Structural pieces persist.
  step(25*60)
  assert(world.chunks.includes(piece))
  assert(piece.body.isSleeping())
  assert(Math.abs(piece.box.min.y)<.1)
  assert(piece.mesh.quaternion.angleTo(world.towers[0].mesh.quaternion)>.1)
  const top=highestBlock(piece),down=v(0,-1,0)
  assert(world.chunkSolid(top.x,top.y,top.z))
  const from=top.clone().add(v(0,12,0))
  const distance=world.trace(from,down)
  assert(world.target===piece)
  assert(distance>11.1&&distance<11.51)
  const physical=piece.body.collider(0).castRay(new Ray(from,down),12,true)
  assert(Math.abs(physical-distance)<.01)
  // Align the cut with the landed wall's local grid, including its rotation.
  const center=piece.bounds.getCenter(v())
  center.x=Math.round(center.x)
  const axis=v(1,0,0).transformDirection(piece.mesh.matrixWorld)
  const removed=world.blast(center.applyMatrix4(piece.mesh.matrixWorld),6,0,'saw',axis)
  assert(removed>0&&removed<piece.cells.length)
  step()
  assert(!world.chunks.includes(piece))
  assert.equal(world.chunks.length,2)
  const [a,b]=world.chunks
  assert(a.body!==b.body)
  assert.equal(a.cells.length+b.cells.length+removed,piece.cells.length)
  assert(a.bounds.min.x>b.bounds.max.x||b.bounds.min.x>a.bounds.max.x)
  conserved()
  assert(world.grab(highestBlock(a).add(v(0,12,0)),down))
  assert(world.held===a)
  const before=a.com.clone()
  world.release(v(0,.6,.8))
  assert(!world.held)
  step(10)
  assert(a.com.y>before.y+1&&a.com.z>before.z+1)
  conserved()
})

test('Debris sleeps, can be thrown again, then retires from the renderer',()=>{
  const rubble=world.rubble
  rubble.spawn(0,3,0,0xffcc00,0,-1,0,.8)
  step(120)
  assert(rubble.parts[0].rest)
  rubble.impulse(v(0,.1,0),5,7)
  assert(!rubble.parts[0].rest)
  step()
  assert(rubble.parts[0].vy>0)
  step(1500)
  assert.equal(rubble.mesh.count,0)
})

test('Every tower can be erased without invisible collisions or unbounded debris',()=>{
  world.blast(v(0,40,0),440,20)
  step()
  assert.equal(world.total,world.broken)
  assert.equal(world.down,lots.length)
  assert(world.towers.every(b=>!b.mesh.visible&&!b.cells.length))
  assert.equal(world.trace(v(8,25,66),v(10,0,-48).normalize(),500),500)
  assert.equal(world.rubble.parts.length,13000)
  assert(world.rubble.mesh.instanceMatrix.array.every(Number.isFinite))
  conserved()
})
