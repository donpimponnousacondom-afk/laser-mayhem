import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,Scene} from 'three'
import {City,physicsReady} from '../blocks.js'
import {Terrain} from '../terrain.js'
import {Career,bazooka} from '../career.js'
import {DistrictClears} from '../clears.js'
import {fireNuke,advanceNuke,nukeTimeScale,armed,NUKE} from '../nuke.js'
import {Game} from '../world.js'

await physicsReady
const store=()=>({getItem(){return this.value},setItem(_,v){this.value=v}})
const v=(x,y,z)=>new Vector3(x,y,z)
const noop=()=>{}
// Voxel row of a cell index in the 23 × 23 × 86 building grid.
const row=i=>Math.floor(i/529)

test('Every career starts with one free nuke, and a reload costs cash',()=>{
  const storage=store()
  const career=new Career(storage)
  assert.equal(career.nukes,1)
  assert(career.hasTool(bazooka.tool))
  // Only one shell fits in the tube.
  career.earn(0,bazooka.cost*3)
  assert.equal(career.buy(bazooka.id),false)
  assert(career.useNuke())
  assert.equal(career.useNuke(),false)
  assert.equal(career.hasTool(bazooka.tool),false)
  assert.equal(new Career(storage).nukes,0)
  const before=career.wallet
  assert(career.buy(bazooka.id))
  assert.equal(career.wallet,before-bazooka.cost)
  assert.equal(new Career(storage).nukes,1)
  const broke=new Career(store())
  broke.useNuke()
  assert.equal(broke.buy(bazooka.id),false)
  assert.equal(broke.nukes,0)
  // Older saves have no field and still get the free shot. Forged counts stay at one.
  const old=store()
  old.setItem('',JSON.stringify({wallet:5}))
  assert.equal(new Career(old).nukes,1)
  old.setItem('',JSON.stringify({nukes:40}))
  assert.equal(new Career(old).nukes,1)
})

const terrain=new Terrain()
const island={terrain,reset:()=>terrain.reset(),damage:()=>[],raycast:()=>Infinity,heightAt:(x,z)=>terrain.heightAt(x,z)}
const city=new City(new Scene(),island)

test('Vaporizing strips a whole building, or only the floors above a cut',()=>{
  city.reset()
  const [a,b]=city.towers.filter(t=>t.cells.length>3000)
  const from=v(0,0,0)
  const broken=city.broken,cells=a.cells.length
  assert.equal(city.vaporize(a,from,40),cells)
  assert.equal(city.broken,broken+cells)
  const low=b.cells.filter(i=>row(i)<10).length
  assert(city.vaporize(b,from,40,10)>0)
  city.step(1/60)
  assert.equal(a.cells.length,0)
  assert(a.down)
  assert(b.cells.length>0&&b.cells.length<=low)
  assert(b.cells.every(i=>row(i)<10))
  assert.equal(city.vaporize(a,from,40),0)
  assert(city.rubble.parts.length>0)
})

function game(){
  const career=new Career(store())
  const fx={exhaust:noop,mushroom:noop,boom:noop,slam:noop}
  const ui={tip:noop,callout:noop,flash:noop,toast:noop,armory:noop}
  const g={city,island,career,fx,ui,tool:7,kick:0,shake:0,bullet:0,flying:false,blitz:null,
    pos:v(8,23,69),vel:v(0,0,0),kickback:v(0,0,0),forward:v(10,-2,-51).normalize(),
    camera:{position:v(8,24.7,69)},scene:{add:noop,remove:noop},sound:{event:noop},
    birds:{nests:[],flock:[],supported:()=>true,dismiss:noop},
    select(i){this.tool=i}}
  g.muzzle=()=>g.camera.position.clone().add(v(.2,-.3,-.6))
  return g
}
function run(g,seconds){
  for(let i=0;i<seconds*60;i++){
    advanceNuke(g,1/60)
    city.step(1/60)
  }
}

test('The super nuke is banned from Blitz and fires once per shell',()=>{
  city.reset()
  const g=game()
  g.blitz={count:0}
  assert.equal(fireNuke(g),false)
  assert.equal(g.career.nukes,1)
  g.blitz=null
  assert(fireNuke(g))
  assert.equal(g.nuke.phase,'flight')
  assert.equal(g.career.nukes,0)
  assert.equal(armed(g),false)
  assert.equal(fireNuke(g),false)
  // The shell flies clear of the muzzle before it finds a target.
  advanceNuke(g,1/60)
  assert.equal(g.nuke.phase,'flight')
  assert.equal(nukeTimeScale(g,1/60),1)
})

test('The shockwave flattens nearly every building and its fallout pays nothing',()=>{
  city.reset()
  const g=game()
  const total=city.towers.length
  assert(fireNuke(g))
  for(let i=0;i<(NUKE.fuse+.1)*60&&g.nuke.phase==='flight';i++)advanceNuke(g,1/60)
  assert.equal(g.nuke.phase,'blast')
  assert(g.nuked)
  assert.equal(g.fallout,Infinity)
  // The flash slows time, then eases back to full speed.
  assert(nukeTimeScale(g,.5)<.5)
  assert.equal(nukeTimeScale(g,3),1)
  run(g,5)
  assert.equal(g.nuke.phase,'cloud')
  // Fallout lingers for a few seconds after the wave, then pay resumes.
  assert(g.fallout>0&&g.fallout<NUKE.linger)
  assert.equal(g.tool,0)
  assert(city.down>=total*.85,city.down+' of '+total)
  assert(city.down<total)
  run(g,NUKE.cloud)
  assert.equal(g.nuke,null)
  assert.equal(g.fallout,0)
})

test('Fallout reports earn no cash or stats, and a nuked city awards no keys',()=>{
  const g=Object.create(Game.prototype)
  Object.assign(g,{career:new Career(store()),pos:v(0,0,0),orbital:{},fallout:3,sound:{event:noop}})
  g.report('tower',v(10,0,0),900,'Crown Plaza')
  g.report('damage',v(10,0,0),400,2,3)
  assert.equal(g.career.wallet,0)
  assert.equal(g.career.stats.towers,0)
  assert.equal(g.career.stats.props,0)
  city.reset()
  for(const b of city.towers)b.down=true
  city.down=city.towers.length
  const career=new Career(store())
  const nuked=new DistrictClears({city,career,nuked:true,pos:v(0,0,0)})
  assert.equal(nuked.notice.length,0)
  assert.equal(career.keys,0)
  const fair=new DistrictClears({city,career,nuked:false,pos:v(0,0,0)})
  assert(fair.notice.length>0)
  assert(career.keys>0)
  city.reset()
})
