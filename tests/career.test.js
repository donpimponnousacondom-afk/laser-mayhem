import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Career} from '../career.js'
import {Game,physicsReady} from '../world.js'

await physicsReady
const store=()=>({
  getItem(){return this.value},
  setItem(k,v){this.value=v}
})

test('Starter tools, prices, caps and toggles persist through a reload',()=>{
  const storage=store()
  const career=new Career(storage)
  assert.deepEqual([0,1,2,3,4,5].map(i=>career.hasTool(i)),[true,true,true,false,false,false])
  career.earn(649)
  assert.equal(career.buy('saw'),false)
  career.earn(1)
  assert(career.buy('saw'))
  assert.equal(career.wallet,0)
  assert(career.hasTool(3))
  career.earn(20000)
  assert.equal(career.buy('saw'),false)
  assert(career.buy('boots'))
  assert(career.active('boots'))
  assert(career.buy('boots'))
  assert.equal(career.active('boots'),false)
  assert.equal(career.wallet,18300)
  for(let i=0;i<3;i++)assert(career.buy('speed'))
  assert.equal(career.buy('speed'),false)
  const next=new Career(storage)
  assert.equal(next.wallet,7100)
  assert.equal(next.level.speed,3)
  assert(next.hasTool(3))
  assert(!next.active('boots'))
  assert(next.buy('boots'))
  assert.equal(next.wallet,7100)
  assert(next.active('boots'))
})

test('Small cuts earn the same scrap bonus as a single large cut',()=>{
  const storage=store()
  const career=new Career(storage)
  career.earn(2200)
  career.buy('profit')
  for(let i=0;i<20;i++)career.earn(1)
  assert.equal(career.wallet,30)
  assert.equal(career.earn(20,250),280)
  career.save()
  const next=new Career(storage)
  assert.equal(next.wallet,310)
  assert.equal(next.earn(10),15)
})

test('Unavailable storage does not interrupt earning or buying',()=>{
  const career=new Career({getItem(){throw Error()},setItem(){throw Error()}})
  career.earn(1000)
  assert(career.buy('saw'))
  assert(career.hasTool(3))
  assert.equal(career.wallet,350)
})

test('Speed changes actual travel, boots rebound, jetpack climbs and both can be disabled',()=>{
  const g=Object.create(Game.prototype)
  const events=[]
  const f=()=>false
  Object.assign(g,{pos:new Vector3(),vel:new Vector3(),kickback:new Vector3(),career:new Career(store()),
    city:{solid:f,chunkSolid:f},island:{heightAt:()=>0,blocked:f},sound:{event:name=>events.push(name)},
    input:{keys:new Set(['KeyW']),x:0,z:0},yaw:0,pitch:0,jumpTime:0,ground:true,
    speed:0,stepClock:0,stepPhase:0,shake:0})
  const run=n=>{for(let i=0;i<n;i++)g.move(1/60)}
  run(60)
  const base=g.travelSpeed
  g.career.earn(15000)
  g.career.buy('speed')
  run(60)
  assert(g.travelSpeed>base*1.24)
  g.input.keys.clear()
  g.pos.y=8
  g.career.buy('boots')
  run(69)
  assert(events.includes('bounce')&&g.vel.y>10)
  g.career.buy('boots')
  run(180)
  assert(g.ground&&g.pos.y===0)
  g.career.buy('jet')
  g.input.jump=true
  run(60)
  assert(g.thrust&&g.pos.y>30)
  g.career.buy('jet')
  run(10)
  assert(!g.thrust&&g.vel.y<22)
})

