import {districts} from './layout.js'
import {trophies} from './trophies.js'
const validZone=id=>Number.isInteger(id)&&id>=0&&id<districts.length
export const upgrades=[
  {id:'saw',name:'Buzzsaw',icon:'saw',color:'#bbd569',cost:[650],tip:'Send a spinning disc straight through a floor.',tool:3},
  {id:'meteor',name:'Meteor',icon:'meteor',color:'#ff8561',cost:[3800],tip:'Call down a space rock on your crosshair.',tool:4},
  {id:'glove',name:'Grav glove',icon:'glove',color:'#6fdbbc',cost:[6500],tip:'Hold to grab. Swing to smash. Release to throw.',tool:5},
  {id:'speed',name:'Overdrive',icon:'speed',color:'#74cbd2',cost:[400,2400,8400],tip:'Run 25% faster and boost flight speed per level.'},
  {id:'boots',name:'Anti-grav boots',icon:'boots',color:'#e9a1ca',cost:[1700],tip:'Jump higher and bounce off hard landings.',toggle:true},
  {id:'jet',name:'Jetpack',icon:'jet',color:'#ffbe59',cost:[4200],tip:'Hold jump to rocket up. Fly at turbo speed.',toggle:true},
  {id:'cooling',name:'Rapid fire',icon:'rapid',color:'#ff8164',cost:[1200,5200,14500],tip:'Cut weapon cooldowns by 15% per level.'},
  {id:'profit',name:'Scrap bonus',icon:'cash',color:'#91ce73',cost:[2200,11500,34500],tip:'Earn 50% more per block with each level.'},
  // Weapon mods change how an owned tool fires. Each can be switched off for free.
  {id:'cluster',name:'Cluster warheads',icon:'cluster',color:'#ffb35c',cost:[3400],tip:'Rockets burst into a spray of bomblets on impact.',toggle:true,mod:1},
  {id:'triple',name:'Triple blade',icon:'saw',color:'#d6ea7d',cost:[4600],tip:'The buzzsaw throws a fan of three discs.',toggle:true,mod:3,needs:'saw'},
  {id:'shower',name:'Meteor shower',icon:'meteor',color:'#ffa58a',cost:[9800],tip:'A swarm of smaller rocks follows every meteor.',toggle:true,mod:4,needs:'meteor'}
]
// The Mayhem meter releases one payload. Ducks are free. The others are bought once, then equipped.
export const payloads=[
  {id:'ducks',name:'Duck drop',short:'Mayhem',icon:'duckIcon',color:'#ffd84a',cost:0,tip:'Ten rubber ducks with a very short fuse.'},
  {id:'carpet',name:'Carpet bomb',short:'Carpet bomb',icon:'bomb',color:'#ff9470',cost:6000,tip:'A bomber run walks a line of blasts away from you.'},
  {id:'twister',name:'Twister',short:'Twister',icon:'twister',color:'#9fd8ff',cost:8500,tip:'A tornado tears through the city for 12 seconds.'}
]
// A single-shot superweapon on slot 8. Every career starts with one free nuke.
export const bazooka={id:'bijan',name:'Bijan Bazooka',image:'/bijan-face.jpg',color:'#ffd23f',cost:15000,tool:7,
  tip:'One super nuke that flattens nearly the whole island. Its fallout pays nothing. Buy again to reload.'}
// The two final upgrades share one currency, awarded only by a full clear.
export const prizes=[
  {id:'punch',name:'Haymaker',icon:'fist',tip:'Hold to charge, release to punch. Aim down to rip up the street.',tool:6},
  {id:'mega',name:'Supermassive',icon:'well',tip:'Enlarge black holes to swallow whole buildings. Longer cooldown.',toggle:true}
]
export const statKeys=['blocks','towers','props','ufos','mayhem','strikes','slams','contracts','bestChain','blitzBest','blitzRuns','islands']
export const cash=n=>'$'+n.toLocaleString('en-US')
const saveKey='mayhem.career.v2'
const clean=n=>Number.isSafeInteger(n)&&n>=0?n:0
const trophyIds=new Set(trophies.map(t=>t.id))
export class Career {
  constructor(storage){
    let data={}
    try{
      this.storage=storage||localStorage
      data=JSON.parse(this.storage.getItem(saveKey))||{}
    }catch{}
    this.wallet=clean(data.wallet)
    this.strikes=data.strikes===1?1:0
    this.level={}
    this.off={}
    for(const entry of upgrades){
      this.level[entry.id]=Math.min(entry.cost.length,clean(data.level?.[entry.id]))
      if(entry.toggle)this.off[entry.id]=!!data.off?.[entry.id]
    }
    for(const entry of payloads)this.level[entry.id]=entry.cost?Math.min(1,clean(data.level?.[entry.id])):1
    this.payload=payloads.some(p=>p.id===data.payload&&this.level[p.id])?data.payload:'ducks'
    this.clears=Array.isArray(data.clears)?[...new Set(data.clears.filter(validZone))].slice(0,prizes.length):[]
    let earned=this.clears.length
    for(const entry of prizes){
      const owned=earned>0&&data.level?.[entry.id]===1
      this.level[entry.id]=owned?1:0
      if(owned)earned--
      if(entry.toggle)this.off[entry.id]=owned&&!!data.off?.[entry.id]
    }
    this.stats={}
    for(const key of statKeys)this.stats[key]=clean(data.stats?.[key])
    this.trophies=Array.isArray(data.trophies)?[...new Set(data.trophies.filter(id=>trophyIds.has(id)))]:[]
    this.visited=Array.isArray(data.visited)?[...new Set(data.visited.filter(k=>typeof k==='string'&&k.length<=96))].slice(-40):[]
    this.stats.islands=Math.max(this.stats.islands,this.visited.length)
    // Contracts validate their own shape. Anything unexpected is regenerated.
    this.jobs=data.jobs&&typeof data.jobs==='object'?data.jobs:null
    // Older saves have no field yet, so they also get the free first shot.
    this.nukes=data.nukes===0?0:1
    this.fraction=0;this.pending=false
  }
  save(){
    if(!this.pending)return
    const {wallet,level,off,strikes,clears,payload,stats,trophies,visited,jobs,nukes}=this
    try{this.storage.setItem(saveKey,JSON.stringify({wallet,level,off,strikes,clears,payload,stats,trophies,visited,jobs,nukes}));this.pending=false}catch{}
  }
  useNuke(){
    if(!this.nukes)return false
    this.nukes=0;this.pending=true;this.save()
    return true
  }
  giveStrike(){this.strikes=1;this.pending=true;this.save()}
  useStrike(){
    if(!this.strikes)return false
    this.strikes=0;this.pending=true;this.save()
    return true
  }
  earn(blocks,bonus=0){
    this.fraction+=blocks*(1+this.level.profit*.5)+bonus
    const whole=Math.floor(this.fraction)
    this.fraction-=whole
    this.wallet+=whole
    this.pending=true
    return whole
  }
  // Lifetime counters only ever grow. best() keeps the highest value seen.
  record(key,n=1){
    if(!(key in this.stats)||!(n>0))return
    this.stats[key]=Math.min(Number.MAX_SAFE_INTEGER,this.stats[key]+Math.floor(n))
    this.pending=true
  }
  best(key,value){
    if(!(key in this.stats)||!(value>this.stats[key]))return false
    this.stats[key]=Math.floor(value);this.pending=true
    return true
  }
  visit(key){
    if(typeof key!=='string'||this.visited.includes(key))return false
    this.visited.push(key)
    if(this.visited.length>40)this.visited.shift()
    this.best('islands',this.stats.islands+1)
    this.pending=true
    return true
  }
  get cooldown(){return 1-.15*this.level.cooling}
  active(id){return !!this.level[id]&&!this.off[id]}
  get keys(){return this.clears.length-this.level.punch-this.level.mega}
  clearDistrict(key){
    if(!validZone(key)||this.clears.length>=prizes.length||this.clears.includes(key))return false
    this.clears.push(key)
    this.pending=true;this.save()
    return true
  }
  hasTool(i){
    if(i===6)return this.active('punch')
    if(i===bazooka.tool)return this.nukes>0
    return i>=0&&i<3 || this.active(upgrades.find(entry=>entry.tool===i)?.id)
  }
  // A mod is live only while both the mod and its base tool are available.
  mod(tool){
    const entry=upgrades.find(e=>e.mod===tool)
    return !!entry&&this.active(entry.id)&&this.hasTool(tool)
  }
  buy(id){
    if(id===bazooka.id){
      // Holds one shell at a time.
      if(this.nukes||this.wallet<bazooka.cost)return false
      this.wallet-=bazooka.cost;this.nukes=1
      this.pending=true;this.save()
      return true
    }
    const special=prizes.find(a=>a.id===id)
    if(special){
      if(this.level[id]&&special.toggle)this.off[id]=!this.off[id]
      else if(this.level[id]||this.keys<1)return false
      else this.level[id]=1
      this.pending=true;this.save()
      return true
    }
    const load=payloads.find(a=>a.id===id)
    if(load){
      if(!this.level[id]){
        if(this.wallet<load.cost)return false
        this.wallet-=load.cost;this.level[id]=1
      }
      this.payload=id
      this.pending=true;this.save()
      return true
    }
    const item=upgrades.find(a=>a.id===id)
    if(!item)return false
    if(item.needs&&!this.level[item.needs])return false
    const n=this.level[id]
    if(item.toggle&&n)this.off[id]=!this.off[id]
    else{
      const cost=item.cost[n]
      if(cost===undefined||this.wallet<cost)return false
      this.level[id]++
      this.wallet-=cost
      this.off[id]=false
    }
    this.pending=true;this.save()
    return true
  }
}
