import {test} from 'node:test'
import assert from 'node:assert/strict'
import {pointerLock} from '../pointer.js'

function page(t){
  const doc=globalThis.document=new EventTarget()
  t.after(()=>delete globalThis.document)
  const canvas={}
  const state={pauses:0,locks:0,hints:0}
  const signal=object=>{
    doc.pointerLockElement=object
    doc.dispatchEvent(new Event('pointerlockchange'))
  }
  doc.exitPointerLock=()=>signal(null)
  const capture=pointerLock(canvas,{
    touch:false,
    pause(){state.pauses++;capture.leave()},
    hint(){state.hints++},
    acquired(){state.locks++}
  })
  return {canvas,doc,state,capture,signal}
}

test('A denied mouse lock retries with the next canvas gesture',async t=>{
  const {canvas,state,capture,signal}=page(t)
  canvas.requestPointerLock=()=>Promise.reject(new Error('No gesture'))
  capture.enter()
  await Promise.resolve()
  assert.equal(state.hints,1)
  canvas.requestPointerLock=()=>signal(canvas)
  capture.request()
  assert(capture.locked())
  assert.equal(state.locks,1)
  assert.equal(state.pauses,0)
  signal(null)
  assert.equal(state.pauses,1)
  capture.enter()
  assert(capture.locked())
})

test('Unrelated errors and late grants cannot lock a dialog or poison a new request',async t=>{
  const {canvas,state,capture,signal}=page(t)
  let reject
  canvas.requestPointerLock=()=>new Promise((_,no)=>{reject=no})
  capture.enter()
  capture.leave()
  signal(canvas)
  assert(!capture.locked())
  canvas.requestPointerLock=()=>signal(canvas)
  capture.enter()
  reject(new Error('Old failure'))
  await Promise.resolve()
  assert(capture.locked())
  assert.equal(state.hints,0)
  assert.equal(state.pauses,0)
})

test('Legacy mouse capture recovers from pointerlockerror without leaving play',t=>{
  const {canvas,doc,capture,state,signal}=page(t)
  let requests=0
  canvas.requestPointerLock=()=>{requests++}
  capture.enter();capture.request()
  assert.equal(requests,1)
  doc.dispatchEvent(new Event('pointerlockerror'))
  capture.request()
  assert.equal(requests,2)
  signal(canvas)
  assert(capture.locked())
  capture.leave()
  assert.equal(state.pauses,0)
})
