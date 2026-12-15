import {test,beforeEach} from 'node:test'
import assert from 'node:assert/strict'
import {Scene,Vector3} from 'three'
import {City,physicsReady} from '../blocks.js'
import {Terrain} from '../terrain.js'

await physicsReady
const v=(x,y,z)=>new Vector3(x,y,z),terrain=new Terrain(),events=[]
const island={terrain,reset:()=>terrain.reset(),damage:()=>[],raycast:()=>Infinity}
const city=new City(new Scene(),island,(type,at,r,n)=>events.push({type,at,r,n}))
const step=(n=1)=>{for(let i=0;i<n;i++)city.step(1/60)}
const move=(x,y,z,n=60)=>{city.holdGoal.set(x,y,z);step(n)}
function grab(){
  const o=v(8,24.72,69),aim=v(18,29,18).sub(o).normalize()
  assert(city.grab(o,aim))
  step(60)
  move(0,15,36)
  return city.held
}
function conserved(){
  const live=city.towers.concat(city.chunks).reduce((n,b)=>n+b.cells.length,0)
  assert.equal(live+city.broken,city.total)
}
beforeEach(()=>{city.reset();events.length=0})

test('A pile drive breaks the gripped wall, digs once and retains a grabbable shard',()=>{
  const wall=grab()
  move(0,-7,36)
  const slams=()=>events.filter(e=>e.type==='slam')
  assert.equal(slams().length,1)
  assert(terrain.count>10)
  assert(city.broken>0)
  assert(!city.chunks.includes(wall))
  assert(city.held&&city.held.cells.length<wall.cells.length)
  assert(city.rubble.parts.length>0)
  step(150)
  assert.equal(slams().length,1)
  conserved()
  move(0,17,36)
  move(0,-12,36)
  assert.equal(slams().length,2)
  conserved()
})
test('A downward throw craters pavement at the impact point and scatters the wall',()=>{
  const wall=grab()
  city.release(v(0,-1,0))
  step(90)
  const slam=events.find(e=>e.type==='slam')
  assert(slam&&terrain.heightAt(slam.at.x,slam.at.z)<0)
  assert(!city.chunks.includes(wall))
  assert(!city.held&&city.broken>0)
  conserved()
})
test('A dropped section settles inside a cut and wakes when its support is excavated',()=>{
  const wall=grab()
  city.blast(v(0,0,36),8,12,'blast')
  assert(city.trace(v(0,3,36),v(0,-1,0))>8)
  city.release()
  step(640)
  assert(wall.body.isSleeping())
  assert(wall.com.y<0)
  const y=wall.com.y
  terrain.carve(v(0,-5,36),14,11)
  step(100)
  assert(wall.com.y<y-3)
  conserved()
  city.reset()
  assert.equal(terrain.count,0)
  assert.equal(city.trace(v(0,3,36),v(0,-1,0)),3)
})
test('Undermining the whole plaza releases its otherwise intact tower',()=>{
  const tower=city.towers[0]
  terrain.carve(v(18,0,18),17,14)
  step()
  assert.equal(tower.cells.length,0)
  assert(city.chunks.some(b=>b.owner===0&&b.cells.length===tower.total))
  assert(city.down>=1)
  conserved()
})

test('Bringing a wall gently to rest leaves pavement and grip intact',()=>{
  const wall=grab(),size=wall.cells.length
  for(let i=0;i<180;i++)move(0,15-i*.09,36,1)
  step(120)
  assert.equal(terrain.count,0)
  assert.equal(city.held,wall)
  assert.equal(wall.cells.length,size)
  assert(wall.com.y>0)
  conserved()
})

test('Excavation alone never counts toward a building clear or structural score',()=>{
  const p=v(0,0,36)
  const removed=city.blast(p,4,25,'blast')
  step()
  assert(removed>0)
  assert.equal(city.broken,0)
  assert.equal(city.down,0)
  const snapshot=terrain.snapshot(),save=city.snapshot(),floor=terrain.heightAt(0,36)
  city.reset()
  terrain.restore(snapshot)
  city.restore(save)
  step()
  assert.equal(city.trace(v(0,6,36),v(0,-1,0)),6-floor)
  assert.equal(city.trace(v(0,6,36),v(0,-1,0),3),3)
  assert.equal(terrain.consumeChanges().length,0)
  conserved()
})

test('The mega well reaches both rigid sections and small debris beyond the ordinary pull',()=>{
  const wall=grab(),well=wall.com.clone().add(v(60,0,0))
  city.release()
  city.rubble.spawn(1,21,36,0xffffff,0,0,0,.4)
  const part=city.rubble.parts.at(-1)
  city.step(1/60,well)
  assert(Math.abs(wall.vel.x)<.1&&Math.abs(part.vx)<.1)
  well.mega=true
  city.step(1/60,well)
  assert(wall.vel.x>2&&part.vx>2)
})
