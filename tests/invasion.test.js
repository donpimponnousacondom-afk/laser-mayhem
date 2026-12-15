import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Scene,Vector3} from 'three'
import {Invasion} from '../invasion.js'

function encounter(aspect=1.6){
  const events=[],blasts=[]
  const camera=new PerspectiveCamera(aspect<1?85:76,aspect,.07,1150)
  camera.position.set(8,24.72,69)
  camera.lookAt(18,29,18)
  camera.updateMatrixWorld()
  const fleet=new Invasion(new Scene(),{
    solid(){return false},
    blast(...args){blasts.push(args)}
  },{event(name){events.push(name)}})
  let time=0
  function step(n){
    for(let i=0;i<n;i++)fleet.update(1/60,time+=1/60,camera)
  }
  return {fleet,camera,events,blasts,step}
}

test('Saucers descend into view on mobile and desktop, respect cover and follow fast travel',()=>{
  for(const aspect of [.46,1.6]){
    const {fleet,camera,step}=encounter(aspect)
    const eye=camera.position
    assert.equal(fleet.trace(eye,new Vector3(0,0,-1)),Infinity)
    fleet.start(camera)
    const high=fleet.ships.map(s=>s.p.y)
    step(180)
    assert.equal(fleet.remaining,3)
    for(const [i,s] of fleet.ships.entries()){
      assert(s.p.y<high[i]-25)
      const projected=s.p.clone().project(camera)
      assert(Math.abs(projected.x)<.85&&Math.abs(projected.y)<.85&&projected.z<1)
      const d=s.p.clone().sub(eye).normalize()
      const distance=fleet.trace(eye,d)
      assert(distance>0&&distance<eye.distanceTo(s.p))
      assert.equal(fleet.trace(eye,d,distance-.01),Infinity)
    }
    camera.position.set(-144,23,-132)
    camera.lookAt(-126,19,-162)
    step(30)
    assert(fleet.ships.every(s=>s.p.distanceTo(eye)<60))
  }
})

test('Ten laser contacts or two RPG impacts down a ship, and victory waits for both crashes',()=>{
  const {fleet,events,camera,step,blasts}=encounter()
  fleet.start(camera,2)
  step(140)
  const [a,b]=fleet.ships
  assert.equal(fleet.blast(new Vector3(500,0,500),2,'laser'),0)
  for(let i=0;i<10;i++){
    const dir=a.p.clone().sub(camera.position).normalize()
    const hit=camera.position.clone().addScaledVector(dir,fleet.trace(camera.position,dir))
    assert.equal(fleet.blast(hit,1.58,'laser'),1)
    assert.equal(a.hp,90-i*10)
    step(6)
  }
  assert.equal(fleet.remaining,1)
  assert.equal(fleet.blast(a.p,2,'laser'),0)
  fleet.blast(b.p,6.65,'blast')
  assert(b.hp>0&&b.hp<b.maxHp)
  fleet.blast(b.p,6.65,'blast')
  assert.equal(fleet.remaining,0)
  assert(!fleet.done)
  assert(events.includes('shield')&&events.includes('saucer'))
  assert.equal(events.filter(x=>x==='down').length,2)
  step(240)
  assert.equal(blasts.length,2)
  assert(blasts.every(([p,r,force,kind])=>p.y<2&&r>0&&force>0&&kind==='ufo'))
  assert(fleet.done)
  fleet.reset()
  assert(!fleet.done&&!fleet.ships.length)
  fleet.start(camera)
  assert(fleet.ships.every(s=>s.hp===s.maxHp))
  fleet.blast(fleet.ships[0].p,14,'blast')
  fleet.reset()
  step(240)
  assert.equal(blasts.length,2)
})
