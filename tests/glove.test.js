import {test, beforeEach} from 'node:test'
import assert from 'node:assert/strict'
import {Scene, Vector3} from 'three'
import {City, physicsReady} from '../blocks.js'

await physicsReady
const v=(x,y,z)=>new Vector3(x,y,z)
const island={reset(){},raycast(){return Infinity},damage(){return []}}
const city=new City(new Scene(),island)
const origin=v(8,24.72,69)

beforeEach(()=>city.reset())

function step(frames){
  for(let i=0;i<frames;i++)city.step(1/60)
}
function move(x,y,z,frames=60){
  city.holdGoal.set(x,y,z)
  step(frames)
}
function grab(target=v(18,29,18)){
  assert(city.grab(origin,target.sub(origin).normalize()))
  const piece=city.held
  step(60)
  assert(piece.com.distanceTo(city.holdGoal)<1,'A newly cut piece should clear its opening')
  return piece
}
function intact(piece,size){
  assert(city.held===piece,'The glove dropped or replaced the swinging chunk')
  assert.equal(piece.cells.length,size)
  assert(piece.cells.every(i=>piece.a[i]))
  // Impact clears the voxel grid immediately. Dirty meshes rebuild next step.
  const remaining=city.towers.concat(city.chunks).reduce(
    (n,b)=>n+(b.dirty?b.cells.filter(i=>b.a[i]).length:b.cells.length),0)
  assert.equal(remaining+city.broken,city.total)
}

test('One grip can smash both sides of a street and still throw the same chunk',()=>{
  const piece=grab(),size=piece.cells.length
  move(0,13,35)
  move(0,13,18)
  for(const [x,tower] of [[-8.5,city.towers[1]],[city.holdDistance,city.towers[0]]]){
    const before=tower.cells.length,broken=city.broken
    move(x,13,18,90)
    assert(tower.cells.length<before,'Expected damage to '+tower.name+' before releasing the grip')
    assert(city.broken>broken)
    if(x<0){
      const settled=city.broken
      step(120)
      assert.equal(city.broken,settled,'Holding still should not keep drilling into the wall')
    }
    intact(piece,size)
  }
  move(0,13,18)
  move(0,29,18)
  const before=city.broken
  city.release(v(1,0,0))
  assert(!city.held)
  assert(piece.body.linvel().x>0)
  step(45)
  assert(city.broken>before,'Throwing after a swing should still damage the wall')
})

test('The pavement stops a downward swing and the glove can lift the same piece again',()=>{
  const piece=grab(),size=piece.cells.length
  move(0,15,36)
  move(0,-6,36)
  assert(piece.com.y>0,'The held wall went through the pavement')
  const before=city.broken
  step(120)
  assert(piece.com.y>0)
  assert.equal(city.broken,before)
  intact(piece,size)
  move(0,15,36)
  assert(piece.com.distanceTo(city.holdGoal)<1)
})

test('A swinging wall can break a loose section on the street',()=>{
  const loose=grab()
  move(0,8,36)
  city.release()
  step(240)
  const piece=grab(v(15,14,18)),size=piece.cells.length
  move(loose.com.x,21,loose.com.z)
  const before=city.broken,cells=loose.cells.slice()
  move(loose.com.x,-2,loose.com.z)
  assert(city.broken>before,'The second wall should crush the first one while held')
  assert(cells.some(i=>!loose.a[i]))
  intact(piece,size)
})

test('After a rebuild the falling upper floors of Crown Plaza can smash Flamingo',()=>{
  // Recycle the original cutout's physics handles before the much larger grab.
  grab()
  city.reset()
  for(let y=.5;y<7;y++)city.blast(v(18,y,23),20,1,'saw',v(0,1,0))
  step(1)
  const piece=grab(v(18,30,18)),size=piece.cells.length
  assert(size>1000)
  const tower=city.towers[1],before=tower.cells.length
  move(18,30,18)
  move(-18,30,18)
  assert(tower.cells.length<before)
  intact(piece,size)
})

test('A rotating cutout hits street furniture only at an occupied voxel',()=>{
  const piece=grab(),size=piece.cells.length
  move(0,14,36)
  const post={x:0,y:3,z:36,w:.3,h:6,d:.3,color:0xeeeeee}
  let dead=false,checks=0
  city.island={...island,
    propContact(box,touches){
      if(dead||box.min.y>6)return null
      checks++
      // Inside the rotated bounding box but away from its occupied cells.
      assert(!touches({...post,...box.min,w:.01,h:.01,d:.01}))
      return touches(post)?post:null
    },
    damage(x,y,z,r){
      if(dead||Math.hypot(x,z-post.z,Math.max(0,y-6))>r)return []
      dead=true
      return [post]
    }
  }
  try{
    move(0,2,36)
    assert(checks>0&&dead)
    assert(city.rubble.parts.length>0)
    intact(piece,size)
  }finally{city.island=island}
})
