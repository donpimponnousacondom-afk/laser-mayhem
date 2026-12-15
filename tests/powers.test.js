import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,Scene} from 'three'
import {City,physicsReady} from '../blocks.js'
import {DistrictClears} from '../clears.js'
import {Career} from '../career.js'
import {forecast} from '../climate.js'
import {address,neighbor} from '../seeds.js'
import {advanceWell,castWell,advancePunch,windUp} from '../powers.js'
import {Terrain} from '../terrain.js'

await physicsReady
const store=()=>({getItem(){return this.value},setItem(_,v){this.value=v}})
const v=(x,y,z)=>new Vector3(x,y,z)
const terrain=new Terrain()
const island={terrain,reset:()=>terrain.reset(),damage:()=>[],raycast:()=>Infinity,heightAt:(x,z)=>terrain.heightAt(x,z)}
const city=new City(new Scene(),island)

test('Only a full district earns a choice, and a second district unlocks the other reward',()=>{
  const storage=store(),career=new Career(storage)
  const g={city,career,pos:v(8,23,69)}
  const clears=new DistrictClears(g)
  const demolish=id=>{
    const b=city.towers[id]
    city.blast(v(b.lot[0],26,b.lot[1]),28,20,'kinetic')
    city.step(1/60)
    assert(b.down)
    clears.update()
  }
  career.earn(1e8)
  const here=clears.here()
  assert.equal(here.percent,0)
  assert.equal(here.lots.length,37)
  here.lots.slice(1).forEach(demolish)
  assert.equal(here.percent,97)
  assert(clears.guide(here))
  assert.equal(career.hasTool(6),false)
  for(const prize of ['punch','mega'])assert.equal(career.buy(prize),false)
  demolish(here.lots[0])
  assert.equal(here.percent,100)
  assert.equal(career.keys,1)
  assert(career.buy('punch'))
  assert(career.hasTool(6))
  assert.equal(career.buy('mega'),false)
  assert.equal(career.clearDistrict(here.id),false)
  assert.equal(new Career(storage).keys,0)
  clears.zones[1].lots.forEach(demolish)
  assert.equal(career.keys,1)
  assert(career.buy('mega'))
  assert(career.active('mega'))
  assert.equal(career.wallet,1e8)
  const restored=new Career(storage)
  assert(restored.active('mega')&&restored.hasTool(6))
  assert.equal(restored.keys,0)
  assert(restored.buy('mega'))
  assert.equal(restored.active('mega'),false)
  city.reset()
  assert.equal(new DistrictClears(g).here().percent,0)
  assert.equal(restored.clearDistrict(here.id),false)
})

test('Choosing Supermassive first and repeated toggles cannot grant a free punch',()=>{
  const storage=store(),c=new Career(storage)
  assert(c.clearDistrict(4))
  assert(c.buy('mega'))
  assert(c.buy('mega'))
  assert(c.buy('mega'))
  assert.equal(c.buy('punch'),false)
  assert.equal(new Career(storage).hasTool(6),false)
  assert.equal(c.clearDistrict(4),false)
  assert(c.clearDistrict(2))
  assert(new Career(storage).buy('punch'))
})

function game(){
  const direction=v(10,4,-51).normalize()
  const at=v(8,24.7,69),noop=()=>{}
  return {city,island,career:new Career(store()),camera:{position:at},forward:direction,
    input:{tap:true,fire:true},flying:false,shake:0,windup:0,kickback:v(),pos:at.clone(),vel:v(),
    cool:Array(7).fill(0),coolSpan:[],fx:{well:noop,boom:noop,punch:noop,slam:noop},
    sound:{event:noop},explode:(p,r,f,kind)=>city.blast(p,r,f,kind)}
}
test('Charge fires on release, cuts through the front tower and flips the street on a low stroke',()=>{
  city.reset()
  let g=game()
  for(let i=0;i<80;i++)windUp(g,1/60)
  assert.equal(city.broken,0)
  assert.equal(g.windup,1)
  g.input.fire=false
  windUp(g,1/60)
  assert(g.punch)
  for(let i=0;i<30;i++)advancePunch(g,1/60)
  assert(!g.punch&&city.broken>2000)
  g.input.tap=true
  windUp(g,1/60)
  assert(!g.punch)
  city.reset()
  g=game()
  g.camera.position.set(0,2,36)
  g.pos.set(0,0,36)
  g.forward.set(0,-1,-.15).normalize()
  g.windup=1;g.input={fire:false,tap:false}
  windUp(g,.01)
  assert(g.punch.along)
  for(let i=0;i<8;i++)advancePunch(g,.08)
  assert(terrain.heightAt(0,6)<0)
  assert(g.vel.y>0)
})

test('Supermassive consumes a wider swath and has a substantially longer recharge',()=>{
  function run(mega){
    city.reset()
    const g=game()
    if(mega){g.career.clearDistrict(0);g.career.buy('mega')}
    g.cool[2]=2.4
    castWell(g,v(18,15,18))
    assert.equal(g.well.mega,mega)
    for(let i=0;i<270;i++)advanceWell(g,1/60)
    assert.equal(g.well,null)
    return {loss:city.broken,cool:g.cool[2]}
  }
  const ordinary=run(false),mega=run(true)
  assert(mega.cool>ordinary.cool*4)
  assert(mega.loss>ordinary.loss*3)
})

test('Neighboring islands change light, with stable weather and independent overrides',()=>{
  const home=address()
  assert.deepEqual(forecast(home),{sky:'golden',weather:'clear'})
  for(const seed of ['MAYHEM','MEGA-DUCK','SALTY']){
    const a=address(seed,-1,8)
    for(const [x,z] of [[1,0],[0,1],[-1,0],[0,-1]]){
      const b=neighbor(a,x,z)
      assert.notEqual(forecast(a).sky,forecast(b).sky)
      assert.deepEqual(forecast(b),forecast(address(seed,b.x,b.z)))
      assert.equal(forecast(b,{sky:'night'}).weather,forecast(b).weather)
      assert.equal(forecast(b,{weather:'snow'}).sky,forecast(b).sky)
      assert.deepEqual(forecast(b,{sky:'neon',weather:'fog'}),{sky:'neon',weather:'fog'})
    }
  }
})

test('The upgraded black hole swallows loose rubble inside its growing horizon',()=>{
  city.reset()
  const g=game()
  g.career.clearDistrict(1)
  g.career.buy('mega')
  const point=v(0,30,36)
  castWell(g,point)
  city.rubble.spawn(1,30,36,0xffffff,0,0,0,.4)
  city.rubble.spawn(17,30,36,0xffffff,0,0,0,.4)
  advanceWell(g,.76)
  city.step(1/60,g.well.p)
  assert(city.rubble.parts[0].dead)
  assert(!city.rubble.parts[1].dead)
  assert.equal(city.broken,0)
})
