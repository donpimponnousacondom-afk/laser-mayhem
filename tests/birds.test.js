import {test,beforeEach} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Scene,Vector3} from 'three'
import {City,physicsReady} from '../blocks.js'
import {Birds} from '../birds.js'
import {districtAt,districts} from '../layout.js'

await physicsReady
const scene=new Scene(), camera=new PerspectiveCamera(76,16/9,.07,850)
const city=new City(scene,{reset(){},damage:()=>[],raycast:(o,d,r)=>r})
const sounds=[], ui={tip(){},toast(){},peck(){pecks++}}
const birds=new Birds(scene,city,{event:name=>sounds.push(name)},ui)
city.birds=birds
city.onBlast=(...args)=>birds.blast(...args)
const start=birds.nests[0]
let time,pecks
function step(seconds,speed=0){
  for(let i=0;i<Math.round(seconds*30);i++){
    camera.position.x+=speed/30
    birds.update(1/30,time+=1/30,camera,speed)
  }
}
function shoot(target){
  const origin=camera.position, dir=target.clone().sub(origin).normalize()
  const t=city.trace(origin,dir)
  assert(t>0&&t<245)
  assert.equal(t,birds.trace(origin,dir,245))
  assert.equal(birds.trace(origin,dir,t-.1),Infinity)
  city.blast(origin.clone().addScaledVector(dir,t),1.6,16,'laser')
}
beforeEach(t=>{
  let seed=72
  t.mock.method(Math,'random',()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return seed/2**32
  })
  city.reset()
  birds.reset()
  birds.enable(true)
  time=pecks=sounds.length=0
  camera.position.set(8,24.72,69)
  camera.rotation.set(.083,-Math.atan2(10,51),0,'YXZ')
  camera.aspect=16/9
  ui.touch=false
  step(1/30)
})

test('All districts have supported nests, and the Flamingo perch is visible from spawn',()=>{
  const found=new Set()
  for(const {base:{x,y,z}} of birds.nests){
    assert(city.solid(x,y-.5,z))
    assert(!city.solid(x,y+.5,z))
    found.add(districtAt(x,z))
  }
  assert.equal(found.size,districts.length)
  assert.equal(birds.flock.length,0)
  camera.updateMatrixWorld()
  const projected=start.bird.clone().project(camera)
  assert(projected.toArray().every(v=>Math.abs(v)<1))
  shoot(start.bird)
  assert(start.gone&&birds.flock.length>1)
  assert(sounds.includes('gull'))
  step(5)
  assert(pecks>0&&pecks<=3)
  assert(sounds.includes('flap')&&sounds.includes('peck'))
})

test('Losing the supporting roof triggers pursuit, and walking away clears it',()=>{
  city.blast(new Vector3(-18,5,18),14,10)
  assert(!start.gone)
  city.step(1/60)
  step(1/30)
  assert(start.gone&&birds.flock.length)
  step(5,10.3)
  assert.equal(birds.flock.length,0)
})

test('Touch players can scatter each incoming gull with the laser',()=>{
  ui.touch=true
  camera.aspect=390/844
  camera.lookAt(start.bowl)
  shoot(start.bowl)
  step(2)
  const attackers=birds.flock.filter(g=>!g.flee)
  assert(attackers.length>1)
  // Target the nearest remaining gull each time. A wing can intercept a
  // shot aimed at another gull behind it, so verify progress on each hit.
  while(attackers.some(g=>!g.flee)){
    const visible=attackers.filter(g=>!g.flee)
    visible.sort((a,b)=>a.p.distanceTo(camera.position)-b.p.distanceTo(camera.position))
    shoot(visible[0].p)
    assert(visible.some(g=>g.flee))
  }
  assert(birds.flock.every(g=>g.flee))
  step(2)
  assert.equal(birds.flock.length,0)
  assert.equal(pecks,0)
})

test('Disabling during an attack clears rendering and hits until enabled again',()=>{
  shoot(start.bowl)
  birds.enable(false)
  const dir=start.bowl.clone().sub(camera.position).normalize()
  assert.equal(birds.trace(camera.position,dir),Infinity)
  assert(!birds.group.visible)
  step(5)
  assert.equal(birds.flock.length+pecks,0)
  birds.enable(true)
  step(1)
  assert(start.gone&&birds.group.visible)
  city.reset()
  birds.reset()
  step(1/30)
  assert(!start.gone)
  shoot(start.bowl)
  assert(birds.flock.length)
})
