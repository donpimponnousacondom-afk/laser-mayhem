import {districts} from './layout.js'
import {TIERS} from './chain.js'

// Three short demolition jobs are always open. Each pays a cash bounty and is
// replaced as soon as it is done. Jobs scale gently with the number completed.
export const SLOTS=3
const toolNames=['laser','RPG','black hole','buzzsaw','meteor','grav glove','Haymaker']
const toolBase=[700,1500,1300,1200,2200,1000,2400]
const fmt=n=>n.toLocaleString('en-US')
const round=(n,step)=>Math.max(step,Math.round(n/step)*step)
const safe=n=>Number.isSafeInteger(n)&&n>=0

export const kinds={
  tool:{weight:5,
    make:(lv,ctx,r)=>{
      const tool=ctx.tools[Math.floor(r()*ctx.tools.length)]
      const target=round(toolBase[tool]*(1+lv*.12),50)
      return {tool,target,reward:target*.6}
    },
    label:c=>'Wreck '+fmt(c.target)+' blocks with the '+toolNames[c.tool]},
  towers:{weight:4,
    possible:(lv,ctx)=>ctx.standing.reduce((a,b)=>a+b,0)>=3,
    make:lv=>{const target=Math.min(10,3+Math.floor(lv/3));return {target,reward:target*330}},
    label:c=>'Bring down '+c.target+' buildings'},
  district:{weight:3,
    possible:(lv,ctx)=>ctx.standing.some(n=>n>=2),
    make:(lv,ctx,r)=>{
      const open=ctx.standing.map((n,id)=>n>=2?id:-1).filter(id=>id>=0)
      const district=open[Math.floor(r()*open.length)]
      const target=Math.min(ctx.standing[district],2+Math.floor(lv/4),6)
      return {district,target,reward:target*450}
    },
    label:c=>'Topple '+c.target+' in '+districts[c.district].name},
  props:{weight:3,
    make:lv=>{const target=round(120+lv*20,10);return {target,reward:target*6}},
    label:c=>'Smash '+c.target+' pieces of street furniture'},
  chain:{weight:3,
    make:(lv,ctx,r)=>{
      const target=lv<2?2:Math.min(4,2+Math.floor(r()*Math.min(3,1+lv/4)))
      return {target,reward:[0,0,900,2400,5200][target]}
    },
    label:c=>'Build a ×'+TIERS[c.target].mult+' '+TIERS[c.target].name+' chain'},
  multi:{weight:2,
    possible:(lv,ctx)=>ctx.standing.reduce((a,b)=>a+b,0)>=3,
    make:lv=>{const target=lv>=8?3:2;return {target,reward:target===3?2800:1200}},
    label:c=>'Topple '+c.target+' buildings within 7 seconds'},
  air:{weight:3,
    make:lv=>{const target=round(450+lv*90,50);return {target,reward:target*.75}},
    label:c=>'Wreck '+fmt(c.target)+' blocks while airborne'},
  slam:{weight:2,
    possible:(lv,ctx)=>ctx.tools.includes(5),
    make:lv=>{const target=Math.min(8,3+Math.floor(lv/4));return {target,reward:target*320}},
    label:c=>'Slam '+c.target+' sections into the street'},
  mayhem:{weight:1,
    make:()=>({target:1,reward:700}),
    label:()=>'Unleash Mayhem'}
}

function valid(c){
  if(!c||typeof c!=='object'||c.done||!kinds[c.kind])return null
  const {kind,target,progress,reward}=c
  if(!safe(target)||!target||!safe(progress)||progress>=target||!safe(reward)||!reward||reward>1e5)return null
  if(kind==='tool'&&!(Number.isInteger(c.tool)&&c.tool>=0&&c.tool<toolNames.length))return null
  if(kind==='district'&&!(Number.isInteger(c.district)&&c.district>=0&&c.district<districts.length))return null
  if(kind==='chain'&&target>=TIERS.length)return null
  const out={kind,target,progress,reward}
  if(kind==='tool')out.tool=c.tool
  if(kind==='district')out.district=c.district
  return out
}

export class Contracts {
  constructor(career,context=()=>({tools:[0,1,2],standing:districts.map(()=>9)}),rand=Math.random){
    this.career=career;this.context=context;this.rand=rand
    const saved=career.jobs
    this.done=safe(saved?.done)?saved.done:0
    this.list=Array.isArray(saved?.list)?saved.list.map(valid).filter(Boolean).slice(0,SLOTS):[]
    this.fresh=[]
    career.jobs=this
    this.fill()
  }
  label(c){return kinds[c.kind].label(c)}
  make(){
    const ctx=this.context(),lv=this.done
    if(!ctx.tools.length)ctx.tools=[0]
    const taken=new Set(this.list.filter(c=>!c.done).map(c=>c.kind))
    let pool=Object.entries(kinds).filter(([k,d])=>!taken.has(k)&&(!d.possible||d.possible(lv,ctx)))
    if(!pool.length)pool=[['mayhem',kinds.mayhem]]
    let roll=this.rand()*pool.reduce((n,[,d])=>n+d.weight,0)
    let pick=pool[pool.length-1]
    for(const entry of pool){if((roll-=entry[1].weight)<0){pick=entry;break}}
    const [kind,def]=pick
    const c={kind,progress:0,...def.make(lv,ctx,this.rand)}
    // Bounties grow 8% per completed job, rounded to a tidy figure.
    c.reward=round(c.reward*(1+Math.min(lv,40)*.08),25)
    return c
  }
  fill(){
    while(this.list.length<SLOTS)this.list.push(this.make())
    this.touch()
  }
  touch(){this.career.pending=true}
  toJSON(){
    return {done:this.done,list:this.list.filter(c=>!c.done).map(({kind,target,progress,reward,tool,district})=>({kind,target,progress,reward,tool,district}))}
  }
  // Progress hooks. Each returns nothing; finished jobs are queued in fresh.
  bump(kind,n,match){
    if(!(n>0))return
    for(const c of this.list){
      if(c.kind!==kind||c.done||(match&&!match(c)))continue
      c.progress=Math.min(c.target,c.progress+Math.floor(n))
      if(c.progress>=c.target)this.complete(c)
    }
    this.touch()
  }
  reach(kind,value){
    for(const c of this.list){
      if(c.kind!==kind||c.done||value<=c.progress)continue
      c.progress=Math.min(c.target,value)
      if(c.progress>=c.target)this.complete(c)
    }
  }
  blocks(n,tool,airborne){
    this.bump('tool',n,c=>c.tool===tool)
    if(airborne)this.bump('air',n)
  }
  tower(district){
    this.bump('towers',1)
    this.bump('district',1,c=>c.district===district)
  }
  props(n){this.bump('props',n)}
  chain(tier){this.reach('chain',tier)}
  multi(n){this.reach('multi',n)}
  slam(){this.bump('slam',1)}
  mayhem(){this.bump('mayhem',1)}
  complete(c){
    c.done=true;c.age=0
    this.done++
    this.career.earn(0,c.reward)
    this.career.record('contracts')
    this.fresh.push(c)
  }
  // Finished jobs linger briefly so the player sees them pay out.
  update(dt){
    let changed=false
    for(let i=0;i<this.list.length;i++){
      const c=this.list[i]
      if(!c.done||(c.age+=dt)<1.9)continue
      this.list[i]=this.make();this.list[i].enter=0;changed=true
    }
    if(changed)this.touch()
    return changed
  }
}
