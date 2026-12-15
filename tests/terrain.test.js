import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Scene, Vector3, Raycaster} from 'three'
import {Terrain} from '../terrain.js'

const v=(x,y,z)=>new Vector3(x,y,z),down=v(0,-1,0)

test('Repeated cuts deepen the ground only where the new cut intersects solid soil',()=>{
  const t=new Terrain()
  assert.equal(t.carve(v(0,4,0),3,3),0)
  assert.equal(t.heightAt(0,0),0)
  assert.equal(t.raycast(v(0,5,0),down),5)
  const removed=t.carve(v(.5,0,.5),4,3)
  assert(removed>40)
  assert.equal(removed,t.depth.reduce((n,h)=>n+h,0))
  assert.equal(t.carve(v(.5,0,.5),4,3),0)
  assert.equal(t.heightAt(.5,.5),-3)
  assert.equal(t.raycast(v(.5,7,.5),down),10)
  assert.equal(t.raycast(v(.5,7,.5),down,9),Infinity)
  assert.equal(t.heightAt(5,.5),0)
  t.carve(v(.5,-3,.5),1,2)
  assert.equal(t.heightAt(.5,.5),-5)
  assert.equal(t.raycast(v(.5,-4,.5),v(1,0,0)),.5)
  assert.equal(t.raycast(v(.5,-4,.5),v(0,1,0)),Infinity)
  t.carve(v(.5,-5,.5),3,40)
  assert.equal(t.heightAt(.5,.5),-16)
  assert.equal(t.raycast(v(.5,-5,.5),down),11)
})

test('Excavation updates all intersected physics tiles and preserves the seawall on restore',()=>{
  const t=new Terrain()
  t.carve(v(0,0,0),3,2)
  assert.deepEqual(t.consumeChanges().sort(),[495,496,527,528])
  assert.deepEqual(t.consumeChanges(),[])
  t.carve(v(290,0,287),17,14)
  assert(t.heightAt(287.8,287.8)<0)
  assert.equal(t.heightAt(288,287.8),0)
  assert(t.consumeChanges().includes(1023))
  const runs=t.snapshot(),depths=t.depth.slice(),count=t.count
  t.reset()
  assert(t.consumeChanges().includes(1023))
  assert.equal(t.snapshot().length,0)
  assert.equal(t.heightAt(0,0),0)
  t.restore(runs)
  assert.deepEqual(t.depth,depths)
  assert.equal(t.count,count)
  assert(t.consumeChanges().includes(1023))
})

test('Crater meshes and grid rays agree for the floor, lateral and sloping hits across a patch seam',()=>{
  const scene=new Scene(), t=new Terrain(scene)
  t.carve(v(0,0,72),8,7)
  t.carve(v(-2,-6,72),3,4)
  t.flush()
  assert.equal(scene.children.length,4)
  for(const origin of [v(-2.31,-5,72.21),v(.28,-1,71.64),v(.28,1.8,71.64)]){
    for(let i=0;i<36;i++){
      const d=v(Math.cos(i),-.32-i*.014,Math.sin(i)).normalize()
      const expected=t.raycast(origin,d)
      const hits=new Raycaster(origin,d).intersectObjects(scene.children)
      assert(hits.length,JSON.stringify({origin,d,i,expected}))
      assert(Math.abs(hits[0].distance-expected)<.00001)
    }
  }
  t.reset()
  t.flush()
  assert.equal(scene.children.length,0)
})
