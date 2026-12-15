import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Scene, Group, PerspectiveCamera, Vector3} from 'three'
import {Career} from '../career.js'
import {Orbital,SIGNAL} from '../orbital.js'

function setup(){
  const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}
  const camera=new PerspectiveCamera(76,1.6,.07,1150)
  camera.position.set(8,24.72,69)
  camera.lookAt(18,29,18)
  const blasts=[],marks=[],events=[]
  const city={
    focus:new Vector3(),broken:0,release(){},solid(){return false},
    trace(o,d,max){return Math.min(42,this.invasion.trace(o,d,max))},
    blast(p,r,force,kind){
      blasts.push({p:p.clone(),kind})
      if(kind==='kinetic')this.broken+=2000
      this.invasion.blast(p,r,kind)
    }
  }
  const game={
    scene:new Scene(),sector:new Group(),city,camera,career:new Career(storage),
    prefs:{invasions:true,shake:false},time:0,tool:0,input:{},speed:0,
    forward:camera.getWorldDirection(new Vector3()),pos:camera.position.clone(),
    vel:new Vector3(),kickback:new Vector3(),rig:{update(){}},
    sound:{event(name){events.push(name)},resetStorm(){},jet(){},laser(){}},
    ui:{tip(){},toast(){},select(){}},clearInputs(){},markGround(p){marks.push(p.clone())}
  }
  game.scene.add(game.sector)
  const orbit=new Orbital(game)
  orbit.link()
  function tick(seconds,step=.125){
    while(seconds>1e-8){
      const dt=Math.min(step,seconds)
      game.time+=dt
      orbit.update(dt)
      seconds-=dt
    }
  }
  function defeat(count){
    assert(orbit.active)
    assert.equal(city.invasion.remaining,count)
    for(const ship of city.invasion.ships){
      const d=ship.p.clone().sub(camera.position).normalize()
      const aim=camera.position.clone().addScaledVector(d,city.trace(camera.position,d,245))
      for(let hit=0;hit<2;hit++)city.blast(aim,6.65,26,'blast')
      assert.equal(ship.hp,0)
    }
    assert.equal(city.invasion.remaining,0)
    assert.equal(game.career.strikes,0,'Wait for every wreck to land')
    tick(4)
    assert(!orbit.active)
    assert.equal(game.career.strikes,1)
  }
  return {game,orbit,tick,defeat,events,marks,blasts,storage}
}

test('A live combo summons two saucers, banks one strike and enforces the next wave cooldown',()=>{
  const {game,orbit,tick,defeat,events,marks,blasts,storage}=setup()
  orbit.signal(500)
  tick(3.5)
  assert.equal(orbit.combo,0)
  orbit.signal(SIGNAL-1)
  tick(2)
  assert(!orbit.busy)
  orbit.signal(1)
  tick(.125)
  assert(orbit.incoming&&!orbit.active)
  tick(5.5)
  defeat(2)
  assert.equal(new Career(storage).strikes,1)
  assert.equal(blasts.filter(b=>b.kind==='ufo').length,2)
  orbit.signal(SIGNAL)
  tick(180)
  assert(!orbit.busy)
  assert.equal(events.filter(x=>x==='reward').length,1)

  orbit.toggle()
  orbit.targetMode(.016)
  assert(orbit.preview.visible)
  orbit.cancel()
  assert(!orbit.aiming&&!orbit.preview.visible)
  assert.equal(game.career.strikes,1)
  orbit.toggle()
  game.input.tap=true
  orbit.targetMode(.016)
  assert(orbit.shot&&!orbit.aiming)
  assert.equal(new Career(storage).strikes,0)
  const target=orbit.target.clone()
  orbit.toggle()
  tick(4.95,.19)
  assert(orbit.cinematic)
  assert.equal(marks.length,0)
  tick(.12)
  assert.equal(orbit.shot.loss,2000)
  tick(4)
  assert(!orbit.busy&&!game.city.orbit)
  assert.deepEqual(marks,[target])
  assert.deepEqual(blasts.filter(b=>b.kind==='kinetic'),[{p:target,kind:'kinetic'}])
  assert.equal(events.filter(x=>x==='kinetic').length,1)
  orbit.toggle()
  assert(!orbit.aiming)
  orbit.signal(SIGNAL)
  tick(1)
  assert(!orbit.busy&&orbit.rest>0)
  tick(45)
  assert(!orbit.busy)
  orbit.signal(SIGNAL)
  tick(6)
  defeat(3)
  assert.equal(orbit.waves,2)
  assert.equal(events.filter(x=>x==='reward').length,2)
})

test('Idle arrivals respect the invasion setting and cancellation grants no strike',()=>{
  const {game,orbit,tick}=setup()
  game.prefs.invasions=false
  orbit.signal(SIGNAL)
  tick(180)
  assert(!orbit.busy)
  game.prefs.invasions=true
  tick(77)
  assert(!orbit.busy)
  tick(2)
  assert(orbit.incoming&&!orbit.active)
  game.prefs.invasions=false
  tick(.125)
  assert(!orbit.busy)
  game.prefs.invasions=true
  tick(82)
  assert(orbit.active)
  assert.equal(game.city.invasion.remaining,2)
  game.prefs.invasions=false
  tick(4)
  assert(!orbit.busy)
  assert.equal(game.city.invasion.remaining,0)
  assert.equal(game.career.strikes,0)
  assert.equal(orbit.rain,0)
})
