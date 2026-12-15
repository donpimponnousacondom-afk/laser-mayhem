import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Scene, Vector3} from 'three'
import {City,lots} from '../blocks.js'
import {construct} from '../architecture.js'

function setup(){
  const events=[]
  const world=new City(new Scene(),{reset(){},raycast(){return Infinity},damage(){return []}},(...a)=>events.push(a))
  return {world,events}
}
const v=(x,y,z)=>new Vector3(x,y,z)

test('Each layout is supported by its foundation and fits its lot',()=>{
  let total=0
  for(let id=0;id<lots.length;id++){
    const coords=new Map()
    const name=construct(id,(x,y,z,color)=>{
      assert([x,y,z].every(Number.isInteger))
      assert(Math.abs(x)<=10&&Math.abs(z)<=10&&y>=0&&y<86&&color>0)
      coords.set([x,y,z].join(),[x,y,z])
    })
    total+=coords.size
    const queue=[...coords.values()].filter(([,y])=>y===0)
    for(const c of queue){
      if(!coords.delete(c.join()))continue
      for(let j=0;j<3;j++)for(const d of [1,-1]){
        const next=c.slice();next[j]+=d
        if(coords.has(next.join()))queue.push(next)
      }
    }
    assert.equal(coords.size,0,name)
  }
  assert(total>70000)
})
test('A small laser cut opens a real passage with undamaged neighbours',()=>{
  const {world}=setup()
  const origin=v(8,24.7,66),direction=v(18,27,18).sub(origin).normalize()
  const t=world.trace(origin,direction)
  assert(t>30&&t<50)
  const point=origin.clone().addScaledVector(direction,t+.03)
  const affected=world.blast(point,2.1,10,'laser')
  world.step(1/60)
  assert(affected>0&&affected<150)
  assert(world.trace(origin,direction)>t+1)
  assert.equal(world.solid(point.x,point.y,point.z),0)
  assert(world.towers.slice(1).every(b=>b.total===b.cells.length))
  assert.equal(world.falling.length,0)
})
test('Disconnected storeys fall under gravity, break up, then reset to pristine state',()=>{
  const {world,events}=setup()
  const initial=world.towers.map(b=>b.cells.length)
  for(let x=10;x<=26;x+=4)for(let z=10;z<=26;z+=4)world.blast(v(x,12,z),3.7,19,'laser')
  world.step(.016)
  assert(world.falling.length>0)
  const chunk=world.falling[0]
  const y=chunk.com.y
  for(let j=0;j<10;j++)world.step(.02)
  assert(chunk.com.y<y)
  assert(chunk.mesh.quaternion.angleTo(world.towers[0].mesh.quaternion)>.005)
  for(let j=0;j<300;j++)world.step(.02)
  assert(events.some(([k])=>k==='crash'))
  assert(world.rubble.parts.length>1000&&world.rubble.parts.length<=13000)
  assert.equal(world.falling.length,0)
  assert.equal(world.towers.reduce((n,b)=>n+b.cells.length,world.broken),world.total)
  world.reset()
  assert.deepEqual(world.towers.map(b=>b.cells.length),initial)
  assert.equal(world.rubble.parts.length+world.broken+world.down,0)
})
test('Every tower can be completely erased and no invisible collision remains',()=>{
  const {world}=setup()
  for(const [x,z] of lots)for(let y=0;y<91;y+=15)world.blast(v(x,y,z),19,20)
  world.step(.017)
  assert.equal(world.total,world.broken)
  assert.equal(world.down,15)
  assert.equal(world.trace(v(8,25,66),v(10,0,-48).normalize()),230)
  assert.equal(world.rubble.parts.length,13000)
  assert(world.rubble.mesh.instanceMatrix.array.every(Number.isFinite))
})

test('Debris sleeps, can be thrown again, then retires from the renderer',()=>{
  const {world}=setup()
  const rubble=world.rubble
  rubble.spawn(0,3,0,0xffcc00,0,-1,0,.8)
  for(let i=0;i<120;i++)world.step(1/60)
  assert(rubble.parts[0].rest)
  rubble.impulse(v(0,.1,0),5,7)
  assert(!rubble.parts[0].rest)
  world.step(1/60)
  assert(rubble.parts[0].vy>0)
  for(let i=0;i<1500;i++)world.step(1/60)
  assert.equal(rubble.mesh.count,0)
})
