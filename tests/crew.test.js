import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,Scene} from 'three'
import {City,physicsReady} from '../blocks.js'
import {Terrain} from '../terrain.js'
import {districts} from '../layout.js'
import {Career,payloads} from '../career.js'
import {Chain,TIERS,CHAIN_WINDOW,TOPPLE_WINDOW} from '../chain.js'
import {Contracts,SLOTS,kinds} from '../contracts.js'
import {trophies,checkTrophies,progress} from '../trophies.js'
import {launchPayload,advanceTwister,advanceBombs,scatterBomblets,advanceBomblets,TWISTER_LIFE,BOMBS} from '../payloads.js'
import {Game,BLITZ_TIME,BLITZ_COUNT} from '../world.js'

await physicsReady
const store=()=>({getItem(){return this.value},setItem(_,v){this.value=v}})
const v=(x,y,z)=>new Vector3(x,y,z)
// A seeded generator keeps contract rolls reproducible.
const seeded=(s=7)=>()=>(s=(s*16807)%2147483647)/2147483647

test('A chain climbs through every tier, then resets once it goes quiet',()=>{
  const chain=new Chain()
  assert.equal(chain.mult,1)
  assert.equal(chain.add(TIERS[1].at-1),0)
  assert.equal(chain.add(1),1)
  assert.equal(chain.mult,1.5)
  assert.equal(chain.name,'Spree')
  // One huge burst can jump several tiers at once and reports the highest.
  assert.equal(chain.add(TIERS[4].at),4)
  assert.equal(chain.mult,3)
  assert.equal(chain.progress,1)
  assert.equal(chain.add(500),0)
  assert.equal(chain.add(0),0)
  assert.equal(chain.add(NaN),0)
  assert.equal(chain.update(CHAIN_WINDOW-.1),0)
  assert.equal(chain.mult,3)
  assert.equal(chain.update(.2),TIERS[1].at+TIERS[4].at+500)
  assert.equal(chain.mult,1)
  assert.equal(chain.peak,4)
  assert.equal(chain.left,0)
})

test('Toppled buildings count as one run only while they fall close together',()=>{
  const chain=new Chain()
  assert.equal(chain.topple(),1)
  chain.update(TOPPLE_WINDOW-1)
  assert.equal(chain.topple(),2)
  chain.update(2)
  assert.equal(chain.topple(),2)
  chain.update(TOPPLE_WINDOW+.1)
  assert.equal(chain.topple(),1)
  assert.deepEqual([1,2,3,4,5,9].map(Chain.multiName),['','Double topple','Triple topple','Quad topple','Mega topple','Mega topple'])
})

test('Contracts fill three distinct jobs that the player can actually do',()=>{
  for(let seed=1;seed<60;seed++){
    const career=new Career(store())
    const jobs=new Contracts(career,()=>({tools:[0,1,2],standing:districts.map(()=>0)}),seeded(seed))
    assert.equal(jobs.list.length,SLOTS)
    assert.equal(new Set(jobs.list.map(c=>c.kind)).size,SLOTS)
    for(const c of jobs.list){
      // No glove, no standing buildings: slam, tower and district jobs are impossible.
      assert(!['slam','towers','district','multi'].includes(c.kind),c.kind)
      if(c.kind==='tool')assert([0,1,2].includes(c.tool))
      assert(c.reward>0&&c.reward%25===0)
      assert(jobs.label(c).length>8)
    }
  }
})

test('Contract progress pays once, then the slot is replaced',()=>{
  const career=new Career(store())
  const jobs=new Contracts(career,undefined,seeded(3))
  jobs.list=[
    {kind:'tool',tool:1,target:100,progress:0,reward:500},
    {kind:'district',district:2,target:2,progress:0,reward:900},
    {kind:'chain',target:2,progress:0,reward:900}
  ]
  jobs.blocks(60,0,false)
  assert.equal(jobs.list[0].progress,0)
  jobs.blocks(60,1,false)
  jobs.blocks(60,1,true)
  assert(jobs.list[0].done)
  assert.equal(jobs.list[0].progress,100)
  jobs.tower(5)
  assert.equal(jobs.list[1].progress,0)
  jobs.tower(2);jobs.tower(2);jobs.tower(2)
  assert(jobs.list[1].done)
  jobs.chain(1)
  assert.equal(jobs.list[2].progress,1)
  jobs.chain(3)
  assert(jobs.list[2].done)
  assert.equal(career.wallet,500+900+900)
  assert.equal(career.stats.contracts,3)
  assert.equal(jobs.done,3)
  assert.equal(jobs.fresh.length,3)
  assert.equal(jobs.update(1),false)
  assert(jobs.update(1))
  assert(jobs.list.every(c=>!c.done&&c.progress===0))
  // Later jobs pay more than the first ones would.
  const early=new Contracts(new Career(store()),undefined,seeded(9)).make()
  const later=Object.assign(new Contracts(new Career(store()),undefined,seeded(9)),{done:20}).make()
  assert.equal(early.kind,later.kind)
  assert(later.reward>early.reward)
})

test('Open contracts survive a reload and tampered saves are rejected',()=>{
  const storage=store()
  const career=new Career(storage)
  const jobs=new Contracts(career,undefined,seeded(5))
  jobs.list[0].progress=Math.floor(jobs.list[0].target/2)
  jobs.done=4
  career.save()
  const restored=new Contracts(new Career(storage),undefined,seeded(5))
  assert.equal(restored.done,4)
  assert.deepEqual(restored.list.map(c=>[c.kind,c.target,c.progress,c.reward]),jobs.list.map(c=>[c.kind,c.target,c.progress,c.reward]))
  const bad=store()
  bad.setItem('',JSON.stringify({jobs:{done:-3,list:[
    {kind:'tool',tool:42,target:10,progress:0,reward:100},
    {kind:'props',target:10,progress:10,reward:100},
    {kind:'chain',target:9,progress:0,reward:100},
    {kind:'nope',target:1,progress:0,reward:1},
    {kind:'air',target:500,progress:0,reward:1e9},
    {kind:'district',district:districts.length,target:2,progress:0,reward:500},
    {kind:'slam',target:3,progress:1,reward:960}
  ]}}))
  const clean=new Contracts(new Career(bad),undefined,seeded(5))
  assert.equal(clean.done,0)
  assert.deepEqual(clean.list[0],{kind:'slam',target:3,progress:1,reward:960})
  assert.equal(clean.list.length,SLOTS)
  for(const kind of Object.keys(kinds))assert.equal(typeof kinds[kind].label({target:2,tool:0,district:0}),'string')
})

test('Weapon mods need their tool, payloads are bought once and stay equipped',()=>{
  const storage=store()
  const career=new Career(storage)
  career.earn(40000)
  assert.equal(career.buy('triple'),false)
  assert.equal(career.mod(3),false)
  assert(career.buy('saw'))
  assert(career.buy('triple'))
  assert(career.mod(3))
  assert(career.buy('triple'))
  assert.equal(career.mod(3),false)
  assert(career.buy('cluster'))
  assert(career.mod(1))
  assert.equal(career.payload,'ducks')
  const cost=payloads.find(p=>p.id==='twister').cost
  const before=career.wallet
  assert(career.buy('twister'))
  assert.equal(career.wallet,before-cost)
  assert(career.buy('ducks'))
  assert.equal(career.payload,'ducks')
  assert(career.buy('twister'))
  assert.equal(career.wallet,before-cost)
  assert.equal(career.payload,'twister')
  const next=new Career(storage)
  assert.equal(next.payload,'twister')
  assert(next.mod(1)&&!next.mod(3))
  assert.equal(new Career(store()).buy('carpet'),false)
  // A save that claims an unowned payload falls back to the ducks.
  const forged=store()
  forged.setItem('',JSON.stringify({payload:'carpet'}))
  assert.equal(new Career(forged).payload,'ducks')
})

test('Trophies pay once from lifetime stats that persist',()=>{
  const storage=store()
  const career=new Career(storage)
  assert.deepEqual(checkTrophies(career),[])
  career.record('towers')
  career.record('mayhem')
  career.record('blocks',-5)
  career.record('nonsense',9)
  assert.deepEqual(checkTrophies(career).map(t=>t.id),['timber','quack'])
  assert.equal(career.wallet,550)
  assert.deepEqual(checkTrophies(career),[])
  assert(career.best('bestChain',4))
  assert.equal(career.best('bestChain',2),false)
  assert.deepEqual(checkTrophies(career).map(t=>t.id),['rampage','apocalypse'])
  assert(career.visit('a'))
  assert.equal(career.visit('a'),false)
  career.save()
  const next=new Career(storage)
  assert.deepEqual(next.trophies,['timber','quack','rampage','apocalypse'])
  assert.equal(next.stats.towers,1)
  assert.equal(next.stats.islands,1)
  assert.deepEqual(checkTrophies(next),[])
  assert.equal(progress(next,trophies.find(t=>t.id==='tipper')),1/50)
  const forged=store()
  forged.setItem('',JSON.stringify({trophies:['timber','fake','timber'],stats:{towers:'lots',blocks:-1}}))
  const odd=new Career(forged)
  assert.deepEqual(odd.trophies,['timber'])
  assert.equal(odd.stats.towers,0)
  assert.equal(odd.stats.blocks,0)
  assert.equal(new Set(trophies.map(t=>t.id)).size,trophies.length)
  assert(trophies.every(t=>t.stat in next.stats&&t.goal>0&&t.reward>0))
})

test('A Blitz counts down, scores only while live and keeps the best run',()=>{
  const g=Object.create(Game.prototype)
  const calls=[],sounds=[]
  Object.assign(g,{career:new Career(store()),orbital:{},transition:null,reset(){},clearInputs(){},
    sound:{event:n=>sounds.push(n),laser(){},jet(){}},
    ui:{toast(){},tip(){},touch:false,callout:m=>calls.push(m),blitzOver:b=>calls.push('over:'+b.score)}})
  g.startBlitz()
  assert.equal(g.blitz.time,BLITZ_TIME)
  g.blitzScore(500)
  assert.equal(g.blitz.score,0)
  for(let i=0;i<BLITZ_COUNT*4;i++)g.advanceBlitz(.25)
  assert.deepEqual(calls,['3','2','1','Go!'])
  g.blitzScore(1234.4)
  g.career.earn(0,700)
  for(let i=0;i<BLITZ_TIME*4-1;i++)g.advanceBlitz(.25)
  assert(!g.blitz.over)
  g.advanceBlitz(.25)
  assert(g.blitz.over)
  assert.equal(calls.at(-1),'over:1234')
  assert.equal(g.blitz.earned,700)
  assert(g.blitz.best)
  assert.equal(g.career.stats.blitzBest,1234)
  g.blitzScore(99)
  assert.equal(g.blitz.score,1234)
  assert.equal(sounds.filter(n=>n==='switch').length,1+(BLITZ_COUNT-1)+10)
  g.startBlitz()
  g.blitz.count=0
  g.blitzScore(10)
  g.advanceBlitz(BLITZ_TIME)
  assert.equal(g.blitz.best,false)
  assert.equal(g.career.stats.blitzBest,1234)
  assert.equal(g.career.stats.blitzRuns,2)
})

const terrain=new Terrain()
const island={terrain,reset:()=>terrain.reset(),damage:()=>[],raycast:()=>Infinity,heightAt:(x,z)=>terrain.heightAt(x,z)}
const city=new City(new Scene(),island)
const noop=()=>{}
function game(payload){
  const career=new Career(store())
  career.payload=payload
  const g={city,island,career,pos:v(8,23,69),forward:v(10,0,-51).normalize(),yaw:0,shake:0,
    bombs:[],bomblets:[],twister:null,sound:{event:noop},ui:{toast:noop},
    fx:{trail:noop,twister:noop,boom:noop},blasts:[]}
  g.explode=(p,r,f)=>{g.blasts.push(p.clone());return city.blast(p,r,f)}
  return g
}
function run(g,seconds,advance){
  for(let i=0;i<seconds*60;i++){
    advance(g,1/60)
    city.step(1/60,g.twister?.eye)
  }
}

test('The carpet bomb walks a line of blasts away from the player',()=>{
  city.reset()
  const g=game('carpet')
  assert(launchPayload(g,g.pos))
  assert.equal(g.bombs.length,BOMBS)
  run(g,5,advanceBombs)
  assert.equal(g.bombs.length,0)
  assert.equal(g.blasts.length,BOMBS)
  // The blasts land ahead of the player and stretch well over a hundred meters.
  const along=g.blasts.map(p=>p.clone().sub(g.pos).dot(g.forward))
  assert(Math.min(...along)>0&&Math.max(...along)>Math.min(...along)+100)
  assert(city.broken>1000)
  assert.equal(launchPayload(game('ducks'),g.pos),false)
})

test('Cluster bomblets scatter and all detonate within a couple of seconds',()=>{
  city.reset()
  const g=game('ducks')
  scatterBomblets(g,v(8,26,30),v(0,0,-1))
  assert.equal(g.bomblets.length,6)
  run(g,2.2,advanceBomblets)
  assert.equal(g.bomblets.length,0)
  assert.equal(g.blasts.length,6)
  const spread=Math.max(...g.blasts.map(a=>Math.max(...g.blasts.map(b=>a.distanceTo(b)))))
  assert(spread>6)
})

test('The twister rips through blocks, moves on and blows itself out',()=>{
  city.reset()
  const g=game('twister')
  assert(launchPayload(g,v(18,0,18)))
  const start=g.twister.p.clone()
  run(g,TWISTER_LIFE/2,advanceTwister)
  assert(g.twister)
  assert(g.twister.p.distanceTo(start)>10)
  assert(city.broken>200)
  run(g,TWISTER_LIFE/2+.1,advanceTwister)
  assert.equal(g.twister,null)
  assert(g.shake>0)
})
